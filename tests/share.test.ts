import { expect, test } from "vitest";
import { hardware, models, type Rig } from "../src/setup/capacity";
import { estimate } from "../src/setup/performance";
import {
  buildUrl,
  readBuild,
  modelUrl,
  badge,
  cardHtml,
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
  const svg = cardSvg([gpu, gpu], {
    ...x,
    model: { ...x.model, name: "<script>" },
  });
  expect(svg).toContain("48 GB");
  expect(svg).toContain("2 × RTX 3090");
  expect(svg).not.toContain("<script>");
  expect(svg).toContain("&lt;script&gt;");
  expect(svg).toContain("SHOULD I GO LOCAL");
  expect(svg).not.toMatch(/CAN I GO LOCAL|MY AI RIG|ESTIMATE|4K speed/i);
});
test("HTML is a standalone table with the same per-user estimates as the card", () => {
  const html = cardHtml([gpu, gpu], x);
  expect(html).toMatch(/^<table\b[\s\S]*<\/table>$/);
  expect(html).toContain('href="https://github.com/Karazzz/should-i-go-local"');
  expect(html).toContain("2 × RTX 3090");
  expect(html).toContain("48 GB");
  expect(html).toContain("Qwen3 4B");
  expect(html).toContain("Q4");
  expect(html).toContain("2 users");
  expect(html).toContain("Multi-GPU split");
  expect(html).toContain(`${Math.floor(x.context / 1024)}K`);
  expect(html).toContain(`${x.speed!.join("–")} tok/s`);
  expect(html).toContain("4K");
  expect(html).not.toMatch(
    /<(img|script|iframe)|#build=|localhost|shields\.io/i,
  );
});
test("Chinese HTML escapes metadata and hides custom names and prices", () => {
  const custom = {
    ...cpu,
    brand: "Custom",
    name: "My PC",
    price: 123456,
    ram: 96,
  };
  const html = cardHtml(
    [custom],
    {
      ...x,
      grade: "maybe",
      deployment: "cpu",
      speed: null,
      model: { ...x.model, name: 'A & B\n\n</td><img src="x">' },
    },
    true,
  );
  expect(html).toContain("Maybe 🤔");
  expect(html).toContain("96 GB");
  expect(html).toContain("纯 CPU");
  expect(html).toContain("2 人");
  expect(html).toMatch(/每人预计速度.*4K.*—/);
  expect(html).toContain("A &amp; B &lt;/td&gt;&lt;img");
  expect(html).not.toMatch(/My PC|123456|<img|\n\n/);
});
test("the illustrated PC reflects the installed hardware without leaking custom names", () => {
  const custom = { ...cpu, name: "My personal PC", brand: "Custom" };
  const svg = cardSvg([custom, gpu, gpu], x);
  expect(svg).not.toContain(custom.name);
  expect(svg).toContain("Custom CPU");
  expect(svg.match(/<g aria-label="GPU /g)).toHaveLength(2);
  expect(svg.match(/<g aria-label="CPU /g)).toHaveLength(1);
  expect(cardSvg([cpu], x)).not.toContain('aria-label="GPU ');
});
test.each([false, true])(
  "model and hardware share the same type size and weight (zh=%s)",
  (zh) => {
    const svg = cardSvg(
      [gpu],
      { ...x, model: { ...x.model, name: "MedGemma 2 26B-A4B" } },
      zh,
    );
    const model = svg.match(/<text ([^>]*)>MedGemma 2 26B-A4B[^<]+/)!;
    const device = svg.match(/<text ([^>]*)>RTX 3090</)!;
    expect(model[0]).toContain(zh ? "2 人" : "2 users");
    for (const attr of [/font-size="\d+"/, /font-weight="[^"]+"/]) {
      expect(model[1].match(attr)?.[0]).toBe(device[1].match(attr)?.[0]);
    }
  },
);
test("long hardware lists wrap between devices above the metrics", () => {
  const processor = hardware.find(
    (p) => p.name === "AMD Ryzen Threadripper PRO 7995WX",
  )!;
  const workstation = hardware.find(
    (p) => p.name === "RTX PRO 6000 Blackwell Workstation Edition",
  )!;
  const svg = cardSvg([processor, workstation, gpu, gpu], x);
  const rows = [
    ...svg.matchAll(/<text x="60" y="(\d+)" [^>]*fill="white"[^>]*>([^<]+)</g),
  ];
  expect(rows.map((row) => row[2])).toEqual([
    processor.name,
    workstation.name,
    "2 × RTX 3090",
  ]);
  const [first, second, third] = rows.map((row) => Number(row[1]));
  expect(second - first).toBeGreaterThan(28);
  expect(third - second).toBeGreaterThan(28);
  expect(third).toBeLessThan(407);
});
test("very large builds mark omitted devices after the last complete name", () => {
  const cards = hardware.filter((p) => p.type === "GPU" && p.name.length > 30);
  const svg = cardSvg(cards.slice(0, 4), x);
  expect(svg).toContain(`${cards[2].name} + …`);
  expect(svg).not.toContain(cards[3].name);
});
test.each([
  ["yes", "Yes 😎"],
  ["maybe", "Maybe 🤔"],
  ["no", "No 😢"],
] as const)(
  "card puts quantization between model and users for %s",
  (grade, title) => {
    const svg = cardSvg([gpu], { ...x, grade });
    expect(svg).toContain(title);
    expect(svg).toMatch(/Qwen3 4B\s+·\s+Q4\s+·\s+2 users/);
    expect(svg).not.toContain("/ Q4");
  },
);
