import { expect, test } from "vitest";
import { hardware, models, upfront } from "../src/setup/capacity";
import { estimate, gpuDevices, ratedLoad } from "../src/setup/performance";
const gpu = hardware.find((c) => c.name === "RTX 3090")!;
test("direct TechPowerUp URLs point at the correct product database", () => {
  const linked = hardware.filter((c) => c.techPowerUp);
  expect(linked.some((p) => p.type === "CPU")).toBe(true);
  expect(linked.some((p) => p.type === "GPU")).toBe(true);
  for (const p of linked) {
    const url = new URL(p.techPowerUp!);
    expect(url.origin).toBe("https://www.techpowerup.com");
    expect(url.pathname, p.name).toMatch(
      p.type === "CPU"
        ? /^\/cpu-specs\/[^/]+\.c\d+\/?$/
        : /^\/gpu-specs\/[^/]+\.[cb]\d+\/?$/,
    );
  }
});
test.each(["Instinct MI250", "Instinct MI250X"])(
  "%s bills one module and reserves memory on both devices when split",
  (name) => {
    const module = hardware.find((c) => c.name === name)!;
    expect(gpuDevices([module])).toMatchObject([
      { vram: 64, bandwidth: 1600 },
      { vram: 64, bandwidth: 1600 },
    ]);
    expect(ratedLoad([module])).toBe(392);
    expect(upfront([{ ...module, owned: false, price: 12345 }], "USD")).toBe(
      12345,
    );
    const big = { ...models[0], weights: 105 };
    expect(estimate([module], big)).toMatchObject({
      fit: "split",
      quant: 4,
      required: 107.7,
    });
    expect(estimate([module], big, { deployment: "single" }).fit).toBe(
      "insufficient",
    );
  },
);
test("diffusion model placement does not claim an autoregressive decode speed", () => {
  const m = models.find((c) => c.name.startsWith("DiffusionGemma"))!;
  expect(estimate([gpu], m)).toMatchObject({
    fit: "single",
    speed: null,
    rate: null,
    grade: "maybe",
  });
});
test("full catalog feeds setup, including photos and professional models", () => {
  expect(hardware.filter((p) => p.type === "GPU").length).toBeGreaterThan(200);
  expect(
    hardware.filter((p) => p.type === "CPU" && p.avx2).length,
  ).toBeLessThan(200);
  expect(hardware.every((p) => p.owned)).toBe(true);
  expect(hardware[0].name).toBe("RTX 5070");
  expect(hardware[0].photo).toMatch(/^\/hardware\//);
  expect(gpu.dense).toContain("INT4");
});
const large = models.find((c) => c.name.includes("70B"))!;
test("full and partial VRAM cases never imply linear pooling", () => {
  expect(estimate([gpu], large).fit).toBe("insufficient");
  expect(estimate([gpu, gpu], large)).toMatchObject({
    fit: "split",
    conditional: true,
  });
  expect(estimate([], large).fit).toBe("unknown");
});
test("small model on one card is an estimate only", () => {
  const capacity = estimate([gpu], models[0]);
  expect(capacity).toMatchObject({ fit: "single" });
  expect(capacity.speed?.[0]).toBeGreaterThan(0);
  expect(capacity.required).toBeGreaterThan(models[0].weights);
});
test("ownership excludes only the purchase and prices are per slot", () => {
  expect(
    upfront(
      [
        { ...gpu, owned: true },
        { ...gpu, owned: false, price: 12345, currency: "USD" },
      ],
      "USD",
    ),
  ).toBe(12345);
  expect(gpu.owned).toBe(true);
  expect(upfront([gpu], "CNY")).toBe(0);
  expect(upfront([{ ...gpu, owned: false, price: null }], "CNY")).toBeNull();
});
