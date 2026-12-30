import { describe, it, expect } from "vitest";
import { commands } from "../src/hub/commands";
import { estimate } from "../src/setup/performance";
import type { Model, Part } from "../src/setup/capacity";

const model: Model = {
  name: "Example",
  repo: "sample/one",
  weights: 10,
  context: 32768,
  layers: 32,
  kvHeads: 8,
};
const gpu = (vram: number): Part => ({
  type: "GPU",
  name: "Card",
  brand: "NVIDIA",
  vram,
  price: null,
  watts: 220,
  owned: true,
  currency: "USD",
});
const cpu: Part = {
  ...gpu(0),
  type: "CPU",
  name: "Processor",
  cores: 8,
  threads: 16,
  ram: 32,
};

describe("local launch commands", () => {
  it("only offers known Q4 tags and chooses the largest single GPU by original index", () => {
    const parts = [gpu(8), gpu(24)];
    const result = commands(
      estimate(parts, { ...model, repo: "Qwen/Qwen3-8B", layers: 36 }),
      parts,
    );
    expect(result?.llama).toContain(
      "llama-cli -hf Qwen/Qwen3-8B-GGUF -hff Qwen3-8B-Q4_K_M.gguf",
    );
    expect(result?.llama).toContain("-sm none -mg 1");
    expect(result?.llama).toContain("-ngl 37");
    expect(result?.ollama).toBe("ollama run qwen3:8b");
    expect(result?.template).toBe(false);
    expect(
      commands(estimate(parts, { ...model, repo: "fork/Qwen3-8B" }), parts)
        ?.ollama,
    ).toBeUndefined();
  });
  it("uses the exact safe imported file and never interpolates display names", () => {
    const m = {
      ...model,
      name: "$BAD",
      q4Source: "gguf",
      ggufFile: "q4/test-Q4_K_M.gguf",
    };
    const result = commands(estimate([cpu], m), [cpu]);
    expect(result?.llama).toContain("-hf sample/one -hff q4/test-Q4_K_M.gguf");
    expect(result?.llama).not.toContain("$BAD");
  });
  it("gives a local template for CPU and uses physical cores", () => {
    const result = commands(estimate([cpu], model), [cpu]);
    expect(result?.llama).toContain("-m ./model-Q4.gguf");
    expect(result?.llama).toContain("-ngl 0");
    expect(result?.llama).toContain("-t 8");
    expect(result?.template).toBe(true);
  });
  it("starts a local server with separate 4K slots and layer splits in device order", () => {
    const parts = [gpu(8), gpu(12)];
    const result = commands(
      estimate(parts, model, { deployment: "split", users: 2 }),
      parts,
    );
    expect(result?.llama).toContain("llama-server --host 127.0.0.1 -np 2");
    expect(result?.llama).toContain("-c 8192");
    expect(result?.llama).toContain("-sm layer -ts 7,11");
    expect(result?.ollama).toBeUndefined();
    const dual = [{ ...gpu(16), devices: 2 }];
    expect(commands(estimate(dual, model), dual)?.llama).toContain("-ts 7,7");
  });
  it("estimates partial GPU layers and distinguishes expert offload", () => {
    const parts = [gpu(6), cpu];
    const x = estimate(parts, model);
    // 5 GB usable VRAM / (10 GB weights + ~0.54 GB cache) * 32 layers.
    expect(commands(x, parts)?.llama).toContain("-ngl 15");
    const moe = estimate(parts, { ...model, active: 0.1 });
    expect(commands(moe, parts)?.llama).toContain("--n-cpu-moe");
  });
  it("limits forced offload when the CPU has only 1 GB free", () => {
    const parts = [gpu(24), { ...cpu, ram: 7 }];
    const x = estimate(parts, model, { deployment: "offload" });
    // At most three average layers can move to system RAM.
    expect(commands(x, parts)?.llama).toContain("-ngl 29");
  });
  it("never downloads a Q4 model when the rig only fits Q3", () => {
    const parts = [gpu(10)];
    const result = commands(
      estimate(parts, { ...model, repo: "Qwen/Qwen3-8B" }),
      parts,
    );
    expect(result?.llama).toContain("-m ./model-Q3.gguf");
    expect(result?.ollama).toBeUndefined();
  });
  it("withholds commands when there is no fit or the runtime is unsupported", () => {
    for (const parts of [[], [gpu(2)]])
      expect(commands(estimate(parts, model), parts)).toBeNull();
    expect(
      commands(estimate([cpu], { ...model, diffusion: true }), [cpu]),
    ).toBeNull();
  });
  it("guards every remote and numeric shell argument", () => {
    const parts = [gpu(16), cpu];
    const x = estimate(parts, model);
    const malicious = "1;touch BAD";
    for (const invalid of [
      { ...x, model: { ...model, repo: "a/b;echo" } },
      { ...x, model: { ...model, layers: malicious } },
      { ...x, users: malicious },
      { ...x, quant: malicious },
    ])
      expect(commands(invalid as typeof x, parts)).toBeNull();
    for (const ggufFile of [
      "../model-Q4_K_M.gguf",
      "a/b;echo-Q4_0.gguf",
      "--other-Q4_0.gguf",
      "$HOME-Q4_K_M.gguf",
    ]) {
      const m = { ...model, q4Source: "gguf", ggufFile };
      const result = commands(estimate(parts, m), parts);
      expect(result?.template).toBe(true);
      expect(result?.llama).not.toContain(ggufFile);
    }
    expect(
      commands(x, [gpu(16), { ...cpu, cores: malicious as unknown as number }])
        ?.llama,
    ).not.toContain("BAD");
  });
});
