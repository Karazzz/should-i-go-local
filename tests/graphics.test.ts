import { expect, test } from "vitest";
import cards from "../src/data/graphics.json";
test("MI250 modules retain aggregate specs and distinct dense peaks", () => {
  for (const [name, dense] of [
    ["Instinct MI250", "INT4 · 362.1 TOPS"],
    ["Instinct MI250X", "INT4 · 383 TOPS"],
  ]) {
    expect(cards.find((c) => c.name === name)).toMatchObject({
      brand: "AMD",
      vram: 128,
      bandwidth: 3200,
      devices: 2,
      dense,
      segment: "Server",
      link: "Infinity Fabric",
    });
  }
  for (const name of ["RX 580 8GB", "GTX 980 Ti", "Quadro M6000 12GB"])
    expect(cards.some((c) => c.name === name)).toBe(true);
});

test("the catalog contains distinct models across all three vendors and professional lines", () => {
  expect(cards.length).toBeGreaterThanOrEqual(220);
  expect(
    new Set(cards.map((card) => card.name.trim().toLowerCase())).size,
  ).toBe(cards.length);
  expect(new Set(cards.map((card) => card.brand))).toEqual(
    new Set(["NVIDIA", "AMD", "Intel"]),
  );
  expect(
    cards.filter(({ name }) =>
      /Quadro|RTX (?:PRO |A|[456]000)|Radeon Pro/i.test(name),
    ).length,
  ).toBeGreaterThanOrEqual(15);
  expect(
    cards.filter(({ name }) => /Instinct|Tesla|[AHB][12]00\b|L40/i.test(name))
      .length,
  ).toBeGreaterThanOrEqual(15);
});

test("industrial modules and workstation GPUs have explicit segment tags and vendor sources", () => {
  for (const segment of ["Industrial", "Workstation"]) {
    const tagged = cards.filter((card) => card.segment === segment);
    expect(tagged.length, segment).toBeGreaterThanOrEqual(8);
    for (const card of tagged) {
      expect(new URL(card.source).hostname).not.toContain("wikipedia.org");
    }
  }
});

test("popular models retain their lookup names and reference power and memory", () => {
  for (const [name, vram, watts] of [
    ["RTX 3090", 24, 350],
    ["RTX 4090", 24, 450],
    ["RTX 5090", 32, 575],
    ["RX 7900 XTX", 24, 355],
    ["Radeon Pro W7800 48GB", 48, 260],
  ]) {
    expect(cards.find((card) => card.name === name)).toMatchObject({
      name,
      vram,
      watts,
    });
  }
});

test("each GPU has sourced positive specs and consistent optional fields", () => {
  for (const card of cards) {
    expect(card.name).toMatch(/\S/);
    expect(new URL(card.source).protocol).toBe("https:");
    for (const value of [card.watts, card.vram, card.bandwidth]) {
      expect(value, card.name).toBeGreaterThan(0);
    }
    if (card.pcie !== undefined) expect(card.pcie).toBeGreaterThan(0);
    if (card.lanes !== undefined)
      expect([1, 2, 4, 8, 16]).toContain(card.lanes);
    if (card.linkBandwidth !== undefined) {
      expect(card.linkBandwidth).toBeGreaterThan(0);
      expect(card.link).toBeTruthy();
      expect(card.link).not.toBe("None");
    }
    if (card.dense !== undefined) {
      expect(card.dense).toMatch(
        /^(?:(?:MX)?FP\d+ · \d+(?:\.\d+)? TFLOPS|INT\d+ · \d+(?:\.\d+)? TOPS)$/,
      );
    }
  }
});

test("memory bandwidth, total peer bandwidth and dense performance remain distinct", () => {
  expect(cards.find((card) => card.name === "RTX 3090")).toMatchObject({
    bandwidth: 936,
    link: "NVLink",
    linkBandwidth: 112.5,
    dense: "INT4 · 568 TOPS",
  });
  expect(cards.find((card) => card.name === "Instinct MI100")).toMatchObject({
    link: "Infinity Fabric",
    linkBandwidth: 276,
  });
  expect(cards.find((card) => card.name === "RTX 5090")).toMatchObject({
    link: "None",
    dense: "FP4 · 1676 TFLOPS",
  });
});
