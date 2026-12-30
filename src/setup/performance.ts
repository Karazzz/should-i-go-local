import type { Part, Model, Fit } from "./capacity.js";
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
const quantSizes = { 4: 1, 3: 0.8, 2: 0.63 };
type Quant = keyof typeof quantSizes;
const minContext = 4096;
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
  const size = (q: Quant) => model.weights * quantSizes[q] + cache;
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
  // Prefer Q4 with offload over lowering weight quality. Try Q3 and Q2 when necessary.
  const quant = !parts.length
    ? 4
    : (([4, 3, 2] as const).find((q) => size(q) <= capacity) ?? 2);
  const weights = model.weights * quantSizes[quant];
  const min = size(quant);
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
