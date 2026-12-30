import { expect, test } from "vitest";
import { hardware, models, type Rig } from "../src/setup/capacity";
import { estimate } from "../src/setup/performance";
import {
  buildUrl,
  readBuild,
  modelUrl,
  badge,
  cardSvg,
} from "../src/share/share";

const gpu = hardware.find((p) => p.name === "RTX 3090")!;
const cpu = hardware.find((p) => p.type === "CPU")!;
const rig: Rig = [
  {
    ...cpu,
    ram: 96,
    channels: 1,
    memorySpeed: 4800,
    owned: false,
    price: 123456,
  },
  null,
  gpu,
  gpu,
  null,
];
const base = "https://user.github.io/test/?private=123#old";
const x = estimate([gpu, gpu], models[0], { deployment: "split", users: 2 });
test("restore both GPUs and CPU memory, never purchase details or the previous URL", () => {
  const link = buildUrl(base, rig, x);
  expect(link).toMatch(/^https:\/\/user.github.io\/test\/#build=[\w-]+$/);
  const restored = readBuild(link)!;
  expect(restored.rig.map((p) => p?.name)).toEqual([
    cpu.name,
    undefined,
    "RTX 3090",
    "RTX 3090",
    undefined,
  ]);
  expect(restored.rig[0]).toMatchObject({
    ram: 96,
    channels: 1,
    memorySpeed: 4800,
    price: null,
    owned: true,
  });
  expect(restored).toMatchObject({
    repo: "Qwen/Qwen3-4B",
    users: 2,
    deployment: "split",
  });
  expect(
    atob(link.split("=")[1].replace(/-/g, "+").replace(/_/g, "/")),
  ).not.toContain("123456");
});
test("omit custom names and arbitrary metadata but preserve capacity", () => {
  const custom = {
    ...gpu,
    brand: "Custom",
    name: "My office computer",
    vram: 33,
  };
  const restored = readBuild(buildUrl(base, [null, null, custom, null]))!;
  expect(restored.rig[2]).toMatchObject({ vram: 33, name: "Custom GPU" });
  expect(restored.rig[2]?.source).toBeUndefined();
});
test("malformed and oversized links do not restore an invalid build", () => {
  for (const value of [
    "%",
    "a".repeat(66000),
    btoa(JSON.stringify({ v: 1, slots: [null, null, "Fake", null], users: 1 })),
  ]) {
    expect(readBuild("https://example.com/#build=" + value)).toBeNull();
  }
  expect(readBuild(base)).toBeNull();
});
test("model badges never embed the machine or previous query", () => {
  const url = modelUrl(base, models[0].repo);
  expect(url).toBe("https://user.github.io/test/?model=Qwen/Qwen3-4B");
  expect(badge(url)).toContain(`](${url})`);
  expect(badge(url)).toContain(
    "https://user.github.io/test/reports/Qwen/Qwen3-4B/badge.svg",
  );
  expect(() => modelUrl(base, "../../evil")).toThrow();
});
test("card is standalone and escapes untrusted metadata", () => {
  const svg = cardSvg(
    [gpu, gpu],
    { ...x, model: { ...x.model, name: "<script>" } },
    "github.com/A/B",
  );
  expect(svg).toContain("48 GB");
  expect(svg).toContain("2 × RTX 3090");
  expect(svg).not.toContain("<script>");
  expect(svg).toContain("&lt;script&gt;");
  expect(svg).toContain("github.com/A/B");
});
test.each([
  ["yes", "Yes 😎"],
  ["maybe", "Maybe 🤔"],
  ["no", "No 😢"],
] as const)("card puts quantization below the %s verdict", (grade, title) => {
  const svg = cardSvg([gpu], { ...x, grade });
  const y = (s: string) =>
    Number(
      svg.match(new RegExp(`<text [^>]*y="(\\d+)"[^>]*>${s}</text>`))?.[1],
    );
  expect(y("/ Q4")).toBeGreaterThan(y(title));
});
