import { expect, test } from "vitest";
import {
  hardware,
  models,
  type Model,
  type Part,
} from "../src/setup/capacity.js";
import { recommend, rankModels } from "../src/advice/rank";
import { planGpus, gpuPool } from "../src/advice/plan";

const model: Model = {
  name: "Qwen3 8B",
  repo: "Qwen/Qwen3-8B",
  weights: 5,
  context: 32768,
  layers: 32,
  kvHeads: 8,
};
const gpu: Part = {
  type: "GPU",
  name: "Card",
  brand: "NVIDIA",
  vram: 12,
  bandwidth: 600,
  watts: 160,
  owned: true,
  price: null,
  currency: "USD",
};
const small = {
  ...model,
  name: "Small",
  repo: "other/Small",
  weights: 2,
  context: 8192,
};
test("laptop GPUs are excluded from add-in board options", () => {
  expect(gpuPool([{ ...gpu, segment: "Laptop" }], true)).toEqual([]);
});
const coder = {
  ...model,
  name: "Coder",
  repo: "01-ai/Yi-Coder-9B-Chat",
  weights: 6,
};

test("empty, insufficient, Q2-only, stalled and unknown-speed setups earn no recommendations", () => {
  for (const parts of [
    [],
    [{ ...gpu, vram: 3 }],
    [{ ...gpu, vram: 5 }],
    [{ ...gpu, bandwidth: 5 }],
    [{ ...gpu, bandwidth: undefined }],
  ])
    expect(recommend(parts, [model])).toEqual([]);
  expect(recommend([gpu], [{ ...model, diffusion: true }])).toEqual([]);
});

test("default picks are estimator results; a larger model that won't fit never displaces a runnable one", () => {
  const huge = { ...model, name: "Huge", weights: 100 };
  expect(recommend([gpu], [huge, model])).toMatchObject([
    { model, fit: "single", quant: 4, context: 32768, users: 1, grade: "yes" },
  ]);
});

test("coding uses checkpoint labels and Chinese uses documented checkpoints, ignoring lookalike publishers", () => {
  const catalog = [small, { ...model, repo: "code/Qwen3-8B" }, coder, model];
  expect(rankModels([gpu], catalog, "coding").map((x) => x.model)).toEqual([
    coder,
  ]);
  expect(rankModels([gpu], catalog, "chinese").map((x) => x.model)).toEqual([
    model,
  ]);
});

test("speed, usable context and model size lead to different picks", () => {
  const catalog = [{ ...coder, context: 16384 }, small, model];
  expect(rankModels([gpu], catalog, "speed")[0].model.name).toBe("Small");
  expect(rankModels([gpu], catalog, "context")[0].model.name).toBe("Qwen3 8B");
  expect(rankModels([gpu], catalog, "size")[0].model.name).toBe("Coder");
});

test("balanced ranking prefers green estimates, then larger Q4 files within the same performance tier", () => {
  expect(
    recommend([gpu], [coder, small, model]).map((x) => x.model.name),
  ).toEqual(["Qwen3 8B", "Small", "Coder"]);
});

test("concurrency ranks by estimated 4K sessions and excludes conditional throughput", () => {
  const conditional = { ...small, hybrid: true };
  expect(
    rankModels([gpu], [model, conditional, small], "sessions").map(
      (x) => x.sessions,
    ),
  ).toEqual([7, 3]);
});

test("a mixed-vendor split is not a safe recommendation", () => {
  const tiny = { ...gpu, vram: 4 };
  expect(recommend([tiny, { ...tiny, brand: "AMD" }], [model])).toEqual([]);
  expect(recommend([tiny, tiny], [model])).toMatchObject([{ fit: "split" }]);
});

test("Chinese Q4 picks fall back to a split for four users at 32K on two RTX 5070s", () => {
  const card = hardware.find((p) => p.name === "RTX 5070")!;
  const parts = [card, card];
  const limits = {
    minQuant: 4,
    users: 4,
    minContext: 32768,
    minRate: 5,
  } as const;
  const picks = rankModels(parts, models, "chinese", limits);
  const qwen = picks.filter((x) => x.model.repo === "Qwen/Qwen3-4B");
  expect(qwen).toMatchObject([
    { deployment: "split", quant: 4, users: 4, context: 32768 },
  ]);
  const catalog = [qwen[0].model];
  expect(
    rankModels(parts, catalog, "chinese", { ...limits, minRate: 20 }),
  ).toEqual([]);
  expect(
    rankModels(parts, catalog, "chinese", { ...limits, minContext: 8192 }),
  ).toMatchObject([{ deployment: "single" }]);
});

test("per-user filters exclude models after concurrency reduces context or speed", () => {
  const catalog = [model];
  const limits = { minContext: 16384, minRate: 15, users: 2 } as const;
  expect(rankModels([gpu], catalog, "balanced", limits)).toMatchObject([
    { users: 2 },
  ]);
  expect(
    rankModels([gpu], catalog, "balanced", { ...limits, users: 4 }),
  ).toEqual([]);
  expect(
    rankModels([gpu], catalog, "balanced", { ...limits, minRate: 26 }),
  ).toEqual([]);
  expect(
    rankModels([gpu], catalog, "balanced", { ...limits, minContext: 32768 }),
  ).toEqual([]);
});

const fast = { ...gpu, name: "Fast", bandwidth: 1000, watts: 350 };
const efficient = { ...gpu, name: "Eco", bandwidth: 300, watts: 95 };
const cpu: Part = {
  ...gpu,
  type: "CPU",
  name: "Chip",
  ram: 64,
  memorySpeed: 4800,
  channels: 2,
  watts: 100,
};

test("an empty rig can plan for any target, grouping identical winners, with GPU slots after CPU slots", () => {
  const plans = planGpus([], model, [fast, efficient], { minRate: 15 });
  expect(plans).toHaveLength(2);
  expect(plans[0]).toMatchObject({
    reasons: ["minimal", "power"],
    watts: 95,
    added: 1,
    removed: 0,
    rig: [null, null, { name: "Eco", owned: false, price: null }, null],
  });
  expect(plans[1]).toMatchObject({
    reasons: ["speed"],
    watts: 350,
    rig: [null, null, { name: "Fast" }, null],
  });
  expect(efficient.owned).toBe(true);
});

test("minimal plan requires no purchase when current equipment suffices", () => {
  const plans = planGpus([gpu], model, [fast, efficient]);
  expect(plans[0]).toMatchObject({
    reasons: ["minimal"],
    added: 0,
    removed: 0,
  });
  expect(plans[0].rig[2]).toBe(gpu);
  expect(plans[1]).toMatchObject({ reasons: ["power"], removed: 1, watts: 95 });
});

test("a low-watt plan can remove an extra GPU without replacing the identical card already present", () => {
  const kept = { ...gpu, price: 38000 };
  const plans = planGpus([kept, fast], model, [gpu]);
  const low = plans.find((x) => x.reasons.includes("power"))!;
  expect(low).toMatchObject({ removed: 1, added: 0, watts: 160 });
  expect(low.rig[2]).toBe(kept);
});

test("minimal upgrade keeps custom CPU settings and both duplicate GPUs when one same-brand addition can complete a split", () => {
  const tiny = { ...gpu, vram: 3 };
  const current = [cpu, tiny, tiny];
  const plans = planGpus(current, model, [tiny, { ...fast, brand: "AMD" }], {
    minRate: 20,
    minQuant: 4,
  });
  expect(plans[0]).toMatchObject({
    added: 1,
    removed: 0,
    watts: 580,
    estimate: { fit: "split" },
    rig: [cpu, null, tiny, tiny, { owned: false, vram: 3 }],
  });
  expect(plans[0].rig[0]).toBe(cpu);
  expect(plans[1].rig[0]).toBe(cpu);
  expect(plans[1].removed).toBe(2);
});

test("Q4 floor needs a second card when Q3 would fit one", () => {
  const card = { ...gpu, vram: 6 };
  expect(planGpus([], model, [card], { minQuant: 3 })[0]).toMatchObject({
    added: 1,
    estimate: { quant: 3 },
  });
  expect(planGpus([], model, [card], { minQuant: 4 })[0]).toMatchObject({
    added: 2,
    estimate: { quant: 4 },
  });
});

test("long context can require a split even though one card holds the 4K workload", () => {
  const plans = planGpus([], model, [gpu], { minContext: 32768, users: 2 });
  expect(plans[0]).toMatchObject({
    added: 2,
    estimate: { fit: "split", users: 2, context: 32768 },
  });
});

test("floating-point noise in split bandwidth cannot justify an extra GPU", () => {
  const plans = planGpus([], { ...model, weights: 14 }, [gpu], { minQuant: 4 });
  expect(plans.find((p) => p.reasons.includes("speed"))?.added).toBe(2);
});

test("reverse planning never relaxes speed, users, native context or available capacity", () => {
  expect(planGpus([], model, [gpu], { minRate: 26, users: 2 })).toEqual([]);
  expect(planGpus([], model, [gpu], { minRate: 51.48 })).toEqual([]);
  expect(planGpus([], model, [gpu], { minContext: 65536 })).toEqual([]);
  expect(planGpus([], { ...model, weights: 100 }, [gpu])).toEqual([]);
  expect(planGpus([], model, [{ ...gpu, bandwidth: undefined }])).toEqual([]);
  expect(planGpus([], model, [{ ...gpu, vram: undefined }])).toEqual([]);
});

test("a server module requires explicit opt-in, and industrial modules stay out of desktop upgrades", () => {
  const server = { ...gpu, name: "B200 SXM" };
  const cards = [cpu, gpu, server, { ...gpu, segment: "Industrial" }];
  expect(gpuPool(cards, false)).toEqual([gpu]);
  expect(gpuPool(cards, true)).toEqual([gpu, server]);
});
