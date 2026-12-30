import type { Part } from "../setup/capacity";
import { kvPerToken, type Estimate } from "../setup/performance";
import { parseRepo, q4File, type HubModel } from "./import";

// Exact Q4_K_M file and library tag checks: docs/hub.md. Never derive a
// download target by appending "-GGUF" to an arbitrary model ID.
const qwen = new Map([
  ["Qwen/Qwen3-0.6B", "0.6"],
  ["Qwen/Qwen3-1.7B", "1.7"],
  ["Qwen/Qwen3-4B", "4"],
  ["Qwen/Qwen3-8B", "8"],
  ["Qwen/Qwen3-14B", "14"],
  ["Qwen/Qwen3-32B", "32"],
]);

function source(model: Estimate["model"], quant: number) {
  const size = qwen.get(model.repo);
  const { ggufFile, q4Source } = model as Partial<HubModel>;
  if (quant === 4) {
    if (q4Source === "gguf" && typeof ggufFile === "string" && q4File(ggufFile))
      return `-hf ${model.repo} -hff ${ggufFile}`;
    if (size && ["4", "8", "14", "32"].includes(size))
      return `-hf Qwen/Qwen3-${size}B-GGUF -hff Qwen3-${size}B-Q4_K_M.gguf`;
  }
  return `-m ./model-Q${quant}.gguf`;
}

const positive = (n: unknown, max: number): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n > 0 && n <= max;

export function commands(x: Estimate, parts: Part[]) {
  const { model, quant, users, deployment } = x;
  const repo = parseRepo(model.repo);
  if (
    x.fit === "insufficient" ||
    x.fit === "unknown" ||
    !x.available[deployment] ||
    model.diffusion ||
    !repo ||
    repo !== model.repo ||
    !positive(model.layers, 1024) ||
    ![2, 3, 4].includes(quant) ||
    ![1, 2, 4, 8].includes(users) ||
    !positive(x.context, 16_777_216) ||
    x.context < 4096
  )
    return null;
  // The estimator's memory and speed comparison uses 4K tokens per user.
  const context = 4096 * users;
  const entry =
    users === 1 ? "llama-cli" : `llama-server --host 127.0.0.1 -np ${users}`;
  const file = source(model, quant);
  const args = [entry, file, `-c ${context}`];
  const cpus = parts.filter((p) => p.type === "CPU");
  const cores = cpus.reduce(
    (n, p) => n + (positive(p.cores, 1024) ? p.cores : 0),
    0,
  );
  if (cores && cpus.every((p) => positive(p.cores, 1024)))
    args.push(`-t ${cores}`);
  if (deployment === "cpu") args.push("-ngl 0");
  else {
    // Preserve rig order: gpuDevices() deliberately sorts for the estimator.
    const memory = parts
      .filter((p) => p.type === "GPU")
      .flatMap((p) => {
        const count = p.devices ?? 1;
        if (
          !positive(count, 64) ||
          typeof p.vram !== "number" ||
          !Number.isFinite(p.vram) ||
          p.vram > 1e6
        )
          return [0];
        return Array<number>(count).fill(
          Math.floor((p.vram / count - 1) * 100) / 100,
        );
      });
    if (!memory.length || memory.some((n) => n <= 0)) return null;
    if (deployment === "single")
      args.push(`-sm none -mg ${memory.indexOf(Math.max(...memory))}`);
    else if (memory.length > 1) args.push(`-sm layer -ts ${memory.join(",")}`);
    let layers = model.layers + 1; // Include the output layer.
    if (deployment === "offload" || deployment === "expert") {
      const gb = x.weights + kvPerToken(model) * context;
      const available = memory.reduce((a, b) => a + b, 0);
      // Approximation for equal-size layers; forced offload keeps a portion on CPU.
      const ram = Math.max(
        0,
        cpus.reduce((sum, p) => sum + (p.ram ?? 0), 0) - 6,
      );
      const partial = Math.max(
        Math.ceil(model.layers * (1 - ram / gb)),
        Math.floor(model.layers * Math.min(0.75, available / gb)),
      );
      if (
        !Number.isSafeInteger(partial) ||
        partial < 0 ||
        partial > model.layers ||
        partial * gb > model.layers * available
      )
        return null;
      if (deployment === "expert")
        args.push(`--n-cpu-moe ${model.layers - partial}`);
      else layers = partial;
    }
    args.push(`-ngl ${layers}`);
  }
  const size = qwen.get(model.repo);
  return {
    llama: args.join(" "),
    template: file.startsWith("-m "),
    ollama:
      size && users === 1 && quant === 4
        ? `ollama run qwen3:${size}b`
        : undefined,
  };
}
