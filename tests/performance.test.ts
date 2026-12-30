import { expect, test } from "vitest";
import { estimate, grade, monthlyPower } from "../src/setup/performance";
import type { Part, Model } from "../src/setup/capacity";
const model: Model = {
  name: "Sample",
  repo: "test/model",
  context: 32768,
  weights: 5,
  layers: 32,
  kvHeads: 8,
};
const gpu: Part = {
  name: "Card",
  type: "GPU",
  brand: "NVIDIA",
  vram: 24,
  bandwidth: 1024,
  watts: 350,
  owned: true,
  currency: "USD",
  price: null,
};
const cpu: Part = {
  name: "Chip",
  type: "CPU",
  brand: "AMD",
  watts: 100,
  owned: true,
  currency: "USD",
  price: null,
  ram: 64,
  memorySpeed: 4800,
  channels: 2,
};
test.each([
  [4, 0.75, 50, "yes"],
  [4, 0.749, 50, "maybe"],
  [4, 0.25, 15, "maybe"],
  [4, 0.2, 5, "maybe"],
  [4, 1, 4.9, "no"],
  [2, 1, 70, "no"],
  [3, 1, 70, "maybe"],
  [8, 1, null, "maybe"],
] as const)("Q%i at %f context and %s tok/s: %s", (q, c, v, result) =>
  expect(grade(q, c, v)).toBe(result),
);
test("single GPU uses same weights for context and throughput, capped by native length", () => {
  const x = estimate([gpu], model);
  expect(x).toMatchObject({ fit: "single", context: 32768, grade: "yes" });
  expect(x.speed?.[0]).toBeGreaterThan(0);
  expect(x.quant).toBeGreaterThanOrEqual(4);
  expect(estimate([{ ...gpu, bandwidth: undefined }], model).grade).toBe(
    "maybe",
  );
});
test("split is conditional and never sums card speeds", () => {
  const small = { ...gpu, vram: 4 };
  const x = estimate([small, small], model);
  expect(x.fit).toBe("split");
  expect(x.grade).toBe("maybe");
  expect(x.speed?.[1]).toBeLessThan(160);
});
test("memory and bandwidth edits drive CPU offload, dense models have no experts", () => {
  const small = { ...gpu, vram: 3 };
  expect(estimate([small], model).grade).toBe("no");
  const x = estimate([small, cpu], model);
  expect(x.fit).toBe("offload");
  expect(x.experts).toBe(false);
  expect(estimate([small, cpu], { ...model, active: 0.15 }).experts).toBe(true);
  expect(estimate([small, { ...cpu, ram: 2 }], model).grade).toBe("no");
  expect(estimate([{ ...cpu, channels: 4 }], model).speed![1]).toBeGreaterThan(
    estimate([cpu], model).speed![1],
  );
});
test("electricity excludes purchase price, distinguishes missing from free", () => {
  expect(monthlyPower([gpu], ".20", 60)).toBe(294);
  expect(monthlyPower([gpu], "0", 60)).toBe(0);
  expect(monthlyPower([gpu], "", 60)).toBeNull();
});
test("never round a speed across a recommendation boundary", () => {
  const card = (target: number) => ({
    ...gpu,
    bandwidth:
      ((model.weights + (4 * 32 * 8 * 128 * 4096) / 1e9) * target) / 0.475,
  });
  expect(estimate([card(4.97)], model).grade).toBe("no");
  expect(estimate([card(14.98)], model).sessions).toBe(0);
  expect(estimate([card(49.96)], model).grade).toBe("maybe");
  expect(estimate([card(10)], model).pace).toBe("slow");
});
test("fallback shows the actual Q3 memory requirement, not Q4", () => {
  expect(estimate([{ ...gpu, vram: 6 }], model)).toMatchObject({
    quant: 3,
    required: 5.6,
  });
});
test("unknown expert placement cannot imply numeric throughput", () => {
  const x = estimate([{ ...gpu, vram: 3 }, cpu], { ...model, active: 0.15 });
  expect(x.speed).toBeNull();
  expect(x.grade).toBe("maybe");
});
test("three green metrics always give Yes even for conditional configurations", () => {
  const small = { ...gpu, vram: 6 };
  for (const x of [
    estimate([gpu], { ...model, hybrid: true }),
    estimate([gpu], { ...model, active: 0.3 }),
    estimate([small, small], model),
  ]) {
    expect(x.conditional).toBe(true);
    expect(x.quant).toBe(4);
    expect(x.share).toBeGreaterThanOrEqual(0.75);
    expect(x.rate).toBeGreaterThanOrEqual(50);
    expect(x.grade).toBe("yes");
  }
});
test("deployment scopes available memory and bandwidth to the selected devices", () => {
  const parts = [gpu, cpu];
  const single = estimate(parts, model, { deployment: "single" });
  const cpuOnly = estimate(parts, model, { deployment: "cpu" });
  expect(cpuOnly).toMatchObject({
    fit: "cpu",
    grade: "maybe",
    rate: estimate([cpu], model).rate,
  });
  expect(single.grade).toBe("yes");
  const offload = estimate(parts, model, { deployment: "offload" });
  expect(offload.fit).toBe("offload");
  expect(offload.rate!).toBeLessThan(single.rate!);
  expect(offload.rate!).toBeGreaterThan(cpuOnly.rate!);
  const split = estimate([gpu, gpu], model, { deployment: "split" });
  expect(split.fit).toBe("split");
  expect(split.rate).toBeCloseTo(single.rate! * 0.75);
  const tiny = { ...gpu, vram: 3 };
  expect(estimate([tiny, cpu], model, { deployment: "single" })).toMatchObject({
    fit: "insufficient",
    grade: "no",
    context: 0,
  });
  expect(estimate([tiny, cpu], model, { deployment: "cpu" }).fit).toBe("cpu");
  expect(
    estimate(parts, { ...model, active: 0.25 }, { deployment: "expert" }),
  ).toMatchObject({ experts: true, rate: null, grade: "maybe" });
});
test("concurrent users share weights but need separate KV caches and decode time", () => {
  const card = { ...gpu, vram: 10 };
  const single = estimate([card], model);
  const dual = estimate([card], model, { users: 2 });
  expect(dual.weights).toBe(single.weights);
  expect(dual.rate).toBeCloseTo(single.rate! / 2);
  expect(dual.context).toBe(Math.floor(single.context / 2));
  expect(dual.grade).toBe("maybe");
  expect(estimate([card], model, { users: 8 })).toMatchObject({
    quant: 3,
    users: 8,
  });
  expect(estimate([{ ...card, vram: 7 }], model, { users: 8 })).toMatchObject({
    fit: "insufficient",
    context: 0,
    rate: null,
    grade: "no",
  });
});
test("a GPU without system RAM cannot fall back to offload when caches do not fit", () => {
  const x = estimate([{ ...gpu, vram: 7 }], model, { users: 8 });
  expect(x.deployment).toBe("single");
  expect(x.available.offload).toBe(false);
  expect(x.shortfall).toBeCloseTo(1.445);
});
