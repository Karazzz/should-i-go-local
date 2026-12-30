import database from "../../benchmarks/community.json";
import { needsDesktopConfirmation } from "../detect/match.js";
import { hardware, models, type Part } from "../setup/capacity.js";
import { estimate, gpuDevices, type Estimate } from "../setup/performance.js";

export const maxBytes = 1_000_000;
type Row = Record<string, unknown>;
const isRow = (r: unknown): r is Row =>
  !!r && typeof r === "object" && !Array.isArray(r);
const integer = (n: unknown, min = 0, max = 1_000_000): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
const rate = (n: unknown): n is number =>
  typeof n === "number" && n > 0 && n <= 10_000_000;

// Require both an exact GGUF stem and a consistent llama_model_desc. A
// family/parameter count alone can't distinguish fine-tunes and base models.
const profiles = models.flatMap((model) => {
  const stem = model.repo.split("/")[1].toLowerCase();
  const match =
    /^(qwen3|qwen2\.5-coder|llama-3\.[123]|gemma-3)-(\d+(?:\.\d+)?)b(?:-|$)/.exec(
      stem,
    );
  if (!match) return [];
  const arch = match[1].startsWith("llama")
    ? "llama"
    : match[1] === "gemma-3"
      ? "gemma3"
      : match[1] === "qwen3"
        ? "qwen3"
        : "qwen2";
  return [{ model, stem, arch, size: match[2] }];
});
const formats = {
  Q2_K: "Q2_K",
  Q3_K_S: "Q3_K - Small",
  Q3_K_M: "Q3_K - Medium",
  Q3_K_L: "Q3_K - Large",
  Q4_0: "Q4_0",
  Q4_1: "Q4_1",
  Q4_K_S: "Q4_K - Small",
  Q4_K_M: "Q4_K - Medium",
};
type Measurement = {
  framework: "llama.cpp";
  build: number;
  repo: string;
  quant: keyof typeof formats;
  deployment: "cpu" | "single" | "split";
  devices: string[];
  backend: string;
  threads: number;
  depth: 4096;
  generated: 128;
  tokPerSec: number;
};
const keys: (keyof Measurement)[] = [
  "framework",
  "build",
  "repo",
  "quant",
  "deployment",
  "devices",
  "backend",
  "threads",
  "depth",
  "generated",
  "tokPerSec",
];
const backends: Record<string, string[]> = {
  NVIDIA: ["CUDA", "Vulkan"],
  AMD: ["ROCm", "HIP", "Vulkan"],
  Intel: ["SYCL", "Vulkan"],
};

function valid(r: unknown): r is Measurement {
  if (
    !isRow(r) ||
    Object.keys(r).length !== keys.length ||
    !keys.every((key) => Object.hasOwn(r, key)) ||
    r.framework !== "llama.cpp" ||
    !integer(r.build, 1) ||
    !integer(r.threads, 1, 4096) ||
    r.depth !== 4096 ||
    r.generated !== 128 ||
    !rate(r.tokPerSec) ||
    typeof r.quant !== "string" ||
    !Object.hasOwn(formats, r.quant) ||
    typeof r.backend !== "string" ||
    !Array.isArray(r.devices) ||
    !integer(r.devices.length, 1, 16)
  )
    return false;
  const profile = profiles.find(({ model }) => model.repo === r.repo);
  if (!profile) return false;
  const parts: Part[] = [];
  for (const name of r.devices) {
    const part = hardware.find((p) => p.name === name);
    if (!part || (part.devices ?? 1) !== 1) return false;
    if (r.deployment === "cpu") {
      if (part.type !== "CPU" || r.backend !== "CPU" || r.devices.length !== 1)
        return false;
    } else if (
      part.type !== "GPU" ||
      needsDesktopConfirmation(part.name) ||
      !backends[part.brand]?.includes(r.backend) ||
      r.deployment !== (r.devices.length === 1 ? "single" : "split")
    )
      return false;
    parts.push(part);
  }
  // CPU RAM is user configurable and isn't reported by llama-bench.
  if (r.deployment === "cpu") return true;
  const setup = estimate(parts, profile.model, {
    deployment: parts.length === 1 ? "single" : "split",
  });
  return setup.context >= 4096 && setup.quant === Number(r.quant[1]);
}

export function validateDatabase(rows: unknown): Measurement[] {
  if (!Array.isArray(rows)) throw new Error("Expected a benchmark array");
  const seen = new Set<string>();
  return rows.map((row, i) => {
    if (!valid(row)) throw new Error(`Invalid benchmark #${i + 1}`);
    const id = JSON.stringify(keys.map((key) => row[key]));
    if (seen.has(id)) throw new Error(`Duplicate benchmark #${i + 1}`);
    seen.add(id);
    return row;
  });
}
export const community = validateDatabase(database);

function devices(r: Row, layers: number) {
  if (
    r.n_gpu_layers === 0 &&
    (r.devices === "none" ||
      (r.devices === "auto" && r.backends === "CPU" && !r.gpu_info))
  ) {
    if (typeof r.cpu_info !== "string") return;
    const name = r.cpu_info
      .replace(/\s+\d+-Core Processor$/i, "")
      .replace(/\(R\)|\(TM\)/gi, "")
      .trim();
    return { devices: [name], deployment: "cpu", backend: "CPU" };
  }
  // gpu_info lists visible devices, even for a restricted -dev. Only use
  // automatic layer placement, with all layers including the output on GPU.
  if (
    r.devices !== "auto" ||
    r.split_mode !== "layer" ||
    r.tensor_split !== "0.00" ||
    r.no_kv_offload !== false ||
    !(r.n_gpu_layers === -1 || integer(r.n_gpu_layers, layers + 1)) ||
    typeof r.gpu_info !== "string" ||
    r.gpu_info.length > 2048
  )
    return;
  const names = r.gpu_info
    .split(",")
    .map((s) =>
      s
        .trim()
        .replace(/^(NVIDIA (?:GeForce )?|AMD (?:Radeon (?=RX ))?|Intel )/i, ""),
    );
  // Catalog defaults such as "RTX 4060 Ti" refer to one specific memory
  // variant. A driver can use the very same string for the other variant.
  if (
    names.length > 16 ||
    names.some(
      (name) =>
        name === "RTX 3060" ||
        hardware.some(
          (p) =>
            p.type === "GPU" &&
            p.name.startsWith(`${name} `) &&
            /^(?:\d+GB|GDDR6)$/.test(p.name.slice(name.length + 1)),
        ),
    )
  )
    return;
  return {
    devices: names,
    deployment: names.length === 1 ? "single" : "split",
    backend: r.backends,
  };
}

function identify(r: Row): Measurement | null {
  if (
    r.n_prompt !== 0 ||
    r.n_gen !== 128 ||
    r.n_depth !== 4096 ||
    (r.framework !== undefined && r.framework !== "llama.cpp") ||
    (r.n_parallel !== undefined && r.n_parallel !== 1) ||
    (r.users !== undefined && r.users !== 1) ||
    r.type_k !== "f16" ||
    r.type_v !== "f16" ||
    r.embeddings !== false ||
    r.n_cpu_moe !== 0 ||
    r.fit_target !== 0 ||
    (r.fit_min_ctx !== undefined && r.fit_min_ctx !== 0) ||
    r.tensor_buft_overrides !== "none" ||
    typeof r.model_filename !== "string" ||
    typeof r.model_type !== "string" ||
    !Number.isSafeInteger(r.model_n_params)
  )
    return null;
  const base = r.model_filename.split(/[\\/]/).pop()!.toLowerCase();
  const suffix = /[.-](q[234]_(?:[01]|k(?:_[sml])?))\.gguf$/.exec(base);
  if (!suffix) return null;
  const quant = suffix[1].toUpperCase() as keyof typeof formats;
  const stem = base.slice(0, suffix.index);
  const profile = profiles.find((p) => p.stem === stem);
  if (!profile || !Object.hasOwn(formats, quant)) return null;
  const { arch, size, model } = profile;
  const desc = r.model_type.replace(" mostly ", " ");
  if (
    desc !== `${arch} ${size}B ${formats[quant]}` ||
    Math.abs(Number(r.model_n_params) / (Number(size) * 1e9) - 1) > 0.2
  )
    return null;
  const row = {
    framework: "llama.cpp",
    build: r.build_number,
    repo: model.repo,
    quant,
    ...devices(r, model.layers),
    threads: r.n_threads,
    depth: r.n_depth,
    generated: r.n_gen,
    tokPerSec: r.avg_ts,
  };
  return valid(row) ? row : null;
}

export type LocalRun = {
  kind: "pp" | "tg" | "pg";
  prompt: number;
  generated: number;
  depth?: number;
  rate: number;
  candidate: Measurement | null;
};

export function parseBench(text: string): LocalRun[] {
  const error = new Error("Invalid llama-bench JSON");
  if (text.length > maxBytes) throw error;
  let rows: unknown;
  try {
    rows = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw error;
  }
  if (!Array.isArray(rows) || !integer(rows.length, 1, 256)) throw error;
  return rows.map((r: unknown) => {
    if (
      !isRow(r) ||
      !integer(r.n_prompt) ||
      !integer(r.n_gen) ||
      (!r.n_prompt && !r.n_gen) ||
      !rate(r.avg_ts) ||
      (r.n_depth !== undefined && !integer(r.n_depth)) ||
      typeof r.model_filename !== "string" ||
      typeof r.model_type !== "string"
    )
      throw error;
    return {
      kind: r.n_prompt ? (r.n_gen ? "pg" : "pp") : "tg",
      prompt: r.n_prompt,
      generated: r.n_gen,
      depth: r.n_depth,
      rate: r.avg_ts,
      candidate: identify(r),
    };
  });
}

export function compatible(rows: Measurement[], x: Estimate, parts: Part[]) {
  if (x.users !== 1 || x.context < 4096 || x.model.diffusion) return [];
  const active =
    x.deployment === "cpu"
      ? parts.filter((p) => p.type === "CPU")
      : gpuDevices(parts).slice(0, x.deployment === "single" ? 1 : undefined);
  if (
    active.some(
      (p) =>
        !hardware.some(
          (h) =>
            h.type === p.type &&
            h.name === p.name &&
            h.brand === p.brand &&
            h.vram === p.vram &&
            h.bandwidth === p.bandwidth,
        ),
    )
  )
    return [];
  const names = active.map((p) => p.name).sort();
  return rows.filter(
    (r) =>
      r.repo === x.model.repo &&
      Number(r.quant[1]) === x.quant &&
      r.deployment === x.deployment &&
      r.devices.length === names.length &&
      [...r.devices].sort().every((name, i) => name === names[i]),
  );
}

export function contribution(run: LocalRun, x: Estimate, parts: Part[]) {
  if (!run.candidate) return null;
  return compatible([run.candidate], x, parts)[0] ?? null;
}
