import { expect, test } from "vitest";
import models from "../src/data/models.json";
test("release metadata is present, calendar-valid and within the catalog cutoff", () => {
  expect(models.length).toBeGreaterThan(70);
  for (const m of models) {
    const date = m.release;
    if (!date)
      throw new Error(
        `${m.repo}: verify weight release and year before merging`,
      );
    expect(date, m.name).toMatch(/^\d{4}(-\d\d(-\d\d)?)?$/);
    expect(new Date(date).toISOString().startsWith(date), m.name).toBe(true);
    expect(date.startsWith(String(m.year)), m.name).toBe(true);
    expect(date <= new Date().toISOString().slice(0, 10)).toBe(true);
  }
});

test("keeps the original model selections in order with unique names and repos", () => {
  expect(models.slice(0, 9).map((m) => m.name)).toEqual([
    "Qwen3 4B",
    "Llama 3.1 8B",
    "Qwen3 8B",
    "Gemma 3 12B",
    "Qwen3 14B",
    "DeepSeek-R1 Distill Qwen 14B",
    "Qwen3 32B",
    "Qwen2.5 Coder 32B",
    "Llama 3.3 70B",
  ]);
  for (const key of ["name", "repo"] as const) {
    expect(new Set(models.map((m) => m[key].trim().toLowerCase())).size).toBe(
      models.length,
    );
  }
});

test("extends the first 45 selections with 20+ Chinese checkpoints across publishers", () => {
  expect(models[44].repo).toBe("Qwen/Qwen3-Next-80B-A3B-Instruct");
  const publishers = new Set([
    "MiniMaxAI",
    "moonshotai",
    "XiaomiMiMo",
    "zai-org",
    "deepseek-ai",
    "tencent",
    "baidu",
    "01-ai",
    "internlm",
  ]);
  const additions = models
    .slice(45)
    .filter((m) => publishers.has(m.repo.split("/")[0]));
  expect(additions.length).toBeGreaterThanOrEqual(20);
  expect(
    new Set(additions.map((m) => m.repo.split("/")[0])).size,
  ).toBeGreaterThanOrEqual(7);
  expect(
    additions.filter((m) => m.year === 2026).length,
  ).toBeGreaterThanOrEqual(5);
});

test("every checkpoint has a usable context and finite memory inputs", () => {
  for (const model of models) {
    const { name, repo, weights, layers, kvHeads, context } = model;
    expect(name.trim()).not.toBe("");
    expect(repo).toMatch(/^[\w.-]+\/[\w.-]+$/);
    expect(Object.values(model), repo).not.toContain(null);
    expect(Number.isFinite(weights) && weights > 0, repo).toBe(true);
    for (const value of [layers, kvHeads, context, model.headDim ?? 128]) {
      expect(Number.isSafeInteger(value) && value > 0, repo).toBe(true);
    }
    if (model.kvBytes !== undefined) {
      expect(
        Number.isSafeInteger(model.kvBytes) && model.kvBytes > 0,
        repo,
      ).toBe(true);
    }
    if (model.active !== undefined) {
      expect(model.active, repo).toBeGreaterThan(0);
      expect(model.active, repo).toBeLessThan(1);
    }
    if (model.hybrid !== undefined)
      expect(typeof model.hybrid, repo).toBe("boolean");
  }
});

test("hybrid Qwen counts full attention only and keeps native context before YaRN", () => {
  const model = models.find((m) => m.repo === "Qwen/Qwen3.6-35B-A3B");
  expect(model).toMatchObject({
    year: 2026,
    hybrid: true,
    layers: 10,
    kvHeads: 2,
    headDim: 256,
    context: 262144,
  });
  expect(model?.active).toBeCloseTo(3 / 35, 4);
  expect(model?.weights).toBeGreaterThan(17.5);
});

test("DeepSeek-R1 MLA caches one compressed latent and RoPE vector per layer", () => {
  const model = models.find((m) => m.repo === "deepseek-ai/DeepSeek-R1-0528");
  expect(model?.kvBytes).toBe(61 * (512 + 64) * 2);
});
