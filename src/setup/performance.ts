import type { Part, Model, Fit, Variant } from "./capacity.js";
export type Deployment = "single" | "split" | "cpu" | "offload" | "expert";
export const userCounts = [1, 2, 4, 8] as const;
export const gradeTitles = { yes: "Yes 😎", maybe: "Maybe 🤔", no: "No 😢" };
export type Users = (typeof userCounts)[number];
function signals(q: number, share: number, rate: number | null) {
  return {
    quant: q >= 4,
    context: share >= 0.75,
    speed: rate !== null && rate >= 50,
  };
}
export function grade(
  q: number,
  share: number,
  rate: number | null,
): keyof typeof gradeTitles {
  if (q <= 2 || share <= 0 || (rate != null && rate < 5)) return "no";
  return Object.values(signals(q, share, rate)).every(Boolean)
    ? "yes"
    : "maybe";
}
export const ratedLoad = (parts: Part[]) =>
  Math.round(parts.reduce((a, c) => a + c.watts, 0) * 0.7);
export function monthlyPower(parts: Part[], rate: string, hours: number) {
  return rate !== "" && parts.length
    ? Math.round((ratedLoad(parts) * hours * Number(rate)) / 10)
    : null;
}
export const kvPerToken = (m: Model) =>
  (m.kvBytes ?? 4 * m.layers * m.kvHeads * (m.headDim ?? 128)) / 1e9;
const minContext = 4096;
export function formatContext(tokens: number) {
  const k = Math.floor(tokens / 1024);
  return k >= 1024 && k % 1024 === 0 ? `${k / 1024}M` : `${k}K`;
}

function choices(
  model: Model,
): { bits: number; gb: number; variant?: Variant }[] {
  const files = model.variants;
  const q4 = files?.find((v) => v.bits === 4);
  // A caller overriding the Q4 baseline has supplied a custom model.
  if (files?.length && (!q4 || q4.gb === model.weights))
    return files.map((variant) => ({
      bits: variant.bits,
      gb: variant.gb,
      variant,
    }));
  if (files) return [{ bits: 4, gb: model.weights }];
  // Preserve the library's legacy estimate for custom inputs without metadata.
  return [
    { bits: 2, gb: model.weights * 0.63 },
    { bits: 3, gb: model.weights * 0.8 },
    { bits: 4, gb: model.weights },
  ];
}
// ROCm enumerates each MI250/MI250X die separately. Keep power and price
// on the physical module and split only its compute resources here.
export function gpuDevices(parts: Part[]) {
  return parts
    .filter((p) => p.type === "GPU" && (p.vram ?? 0) > 1)
    .flatMap((p) => {
      const count = p.devices ?? 1;
      if (count === 1) return p;
      return Array.from({ length: count }, () => ({
        ...p,
        devices: 1,
        vram: p.vram! / count,
        bandwidth: p.bandwidth ? p.bandwidth / count : undefined,
      }));
    })
    .sort((a, b) => b.vram! - a.vram!);
}
export function estimate(
  parts: Part[],
  model: Model,
  {
    deployment: requested,
    users = 1,
  }: { deployment?: Deployment; users?: Users } = {},
) {
  const gpus = gpuDevices(parts);
  const cpus = parts.filter((p) => p.type === "CPU");
  const kv = kvPerToken(model);
  const systemReserve = 6;
  const gpuReserve = 1;
  const ram = Math.max(
    0,
    cpus.reduce((a, c) => a + (c.ram ?? 0), 0) - systemReserve,
  );
  const memory = gpus.map((g) => Math.max(0, g.vram! - gpuReserve));
  const total = memory.reduce((a, b) => a + b, 0);
  const active = model.active ?? 1;
  const available: Record<Deployment, boolean> = {
    single: gpus.length > 0,
    split: gpus.length > 1,
    cpu: ram > 0,
    offload: total > 0 && ram > 0,
    expert: total > 0 && ram > 0 && active < 1,
  };
  const cache = kv * minContext * users;
  const maxCard = memory[0] ?? 0;
  const capacities: Record<Deployment, number> = {
    single: maxCard,
    split: total,
    cpu: ram,
    offload: total + ram,
    expert: total + ram,
  };
  const capacity = requested
    ? available[requested]
      ? capacities[requested]
      : 0
    : total + ram;
  const options = choices(model);
  // Keep 1-bit files visible for comparison, outside the automatic Q4 → Q2 policy.
  const preferred = options
    .filter((v) => v.bits >= 2 && v.bits <= 4)
    .sort((a, b) => b.bits - a.bits);
  const higher = options.filter((v) => v.bits > 4);
  const candidates = preferred.length
    ? preferred
    : higher.length
      ? higher
      : options;
  const selected =
    candidates.find((v) => !parts.length || v.gb + cache <= capacity) ??
    candidates.reduce((a, b) => (a.gb <= b.gb ? a : b));
  const { bits: quant, gb: weights, variant } = selected;
  const min = weights + cache;
  function defaultDeployment(): Deployment {
    if (!total) return "cpu";
    if (maxCard >= min) return "single";
    if (total >= min || !ram) return available.split ? "split" : "single";
    return available.expert ? "expert" : "offload";
  }
  const deployment = requested ?? defaultDeployment();
  const offload = deployment === "offload" || deployment === "expert";
  const fit: Fit | "offload" | "cpu" = !parts.length
    ? "unknown"
    : min > capacity
      ? "insufficient"
      : deployment === "expert"
        ? "offload"
        : deployment;
  const usable = Math.min(capacity, capacities[deployment]);
  const tokens = Math.max(0, Math.floor((usable - weights) / kv));
  const context =
    min <= usable ? Math.min(model.context, Math.floor(tokens / users)) : 0;
  const share = context / model.context;
  const experts = deployment === "expert";
  // Shared weights, separate KV caches. With no batching gain, each user
  // needs one weight read per token. GPU layers split in proportion to VRAM.
  const cpuOnly = deployment === "cpu";
  const cpuCache = cpuOnly ? cache : offload ? Math.max(0, cache - total) : 0;
  // A forced offload still moves a quarter of the weights when VRAM is ample.
  const cpuWeights = cpuOnly
    ? weights
    : offload
      ? Math.min(weights, ram, Math.max(weights * 0.25, min - total))
      : 0;
  const gpuBytes = (weights - cpuWeights) * active * users + cache - cpuCache;
  let seconds = 0,
    known = true;
  const devices = cpuOnly ? 0 : deployment === "single" ? 1 : gpus.length;
  const reserve = !parts.length
    ? gpuReserve
    : devices * gpuReserve + (cpuOnly || offload ? systemReserve : 0);
  for (let i = 0; i < devices; i++) {
    const bw = gpus[i]?.bandwidth;
    if (!bw) known = false;
    else seconds += (gpuBytes * (devices === 1 ? 1 : memory[i] / total)) / bw;
  }
  if (cpuWeights > 0 || cpuCache > 0) {
    const speeds = cpus
      .filter((c) => c.ram)
      .map((c) => (c.memorySpeed ?? 0) * (c.channels ?? 0) * 0.008);
    const bw = speeds.length ? Math.min(...speeds) : 0;
    if (!bw) known = false;
    else seconds += (cpuWeights * active * users + cpuCache) / bw;
  }
  const conditional =
    devices > 1 ||
    fit === "offload" ||
    (cpus.length > 1 && fit === "cpu") ||
    active < 1 ||
    !!model.hybrid;
  const factor =
    (devices > 1 ? 0.75 : 1) *
    (fit === "offload" ? 0.7 : 1) *
    (active < 1 ? 0.65 : 1);
  const peak =
    known &&
    context &&
    seconds > 0 &&
    !model.diffusion &&
    !(offload && active < 1)
      ? factor / seconds
      : null;
  const speed = peak
    ? [0.3, 0.65].map((v) => Math.round(v * peak * 10) / 10)
    : null;
  const rate = peak === null ? null : peak * 0.475;
  const pace =
    rate === null
      ? "unknown"
      : rate < 5
        ? "stall"
        : rate < 15
          ? "slow"
          : rate < 50
            ? "usable"
            : "fast";
  const sessions =
    rate !== null && !conditional && quant >= 4
      ? Math.min(
          Math.floor(tokens / minContext),
          Math.floor((rate * users) / 15),
        )
      : 0;
  return {
    model,
    variant,
    usable,
    reserve,
    available,
    users,
    deployment,
    green: signals(quant, share, rate),
    fit,
    quant,
    context,
    share,
    speed,
    rate,
    pace,
    grade: grade(quant, share, rate),
    experts,
    conditional,
    sessions,
    weights,
    required: Math.ceil((min + reserve) * 10) / 10,
    shortfall: Math.max(0, min - capacity),
  };
}
export type Estimate = ReturnType<typeof estimate>;

export function memoryCharts(x: Estimate) {
  const perToken = kvPerToken(x.model) * x.users;
  function bar(
    label: string,
    weights: number,
    tokens: number,
    variant?: Variant,
  ) {
    const payload = weights + perToken * tokens;
    const state =
      payload > x.usable ? "over" : payload > x.usable * 0.9 ? "tight" : "fits";
    return { label, gb: payload + x.reserve, state, variant };
  }
  const quant = choices(x.model).map((v) =>
    bar(`Q${v.bits}`, v.gb, minContext, v.variant),
  );
  const lengths = new Map<string, number>();
  for (let tokens = minContext; tokens < x.model.context; tokens *= 2)
    lengths.set(formatContext(tokens), tokens);
  // A 4K bar must always cost 4096 tokens, even when 4731 would fit.
  for (const tokens of [x.context, x.model.context]) {
    const k = Math.floor(tokens / 1024);
    if (k) lengths.set(formatContext(tokens), k * 1024);
  }
  const context = [...lengths]
    .sort((a, b) => a[1] - b[1])
    .map(([label, tokens]) => bar(label, x.weights, tokens));
  return { quant, context };
}
