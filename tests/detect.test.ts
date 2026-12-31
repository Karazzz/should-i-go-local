import { expect, test } from "vitest";
import {
  detectRig,
  readDetection,
  suggestions,
  gpuChoices,
} from "../src/detect/match";

const cpu = "AMD Ryzen 9 7950X3D 16-Core Processor";
const name = "NVIDIA GeForce RTX 4090";
const workstation = { cpu, ram: 64, gpus: [{ name, vram: 24 }] };

test("GPU confirmation tries the browser when only integrated graphics were probed", () => {
  const fallback = () => "NVIDIA GeForce RTX 4090";
  expect(
    gpuChoices([{ name: "AMD Radeon(TM) Graphics", vram: 1 }], fallback).map(
      (p) => p.name,
    ),
  ).toEqual(["RTX 4090"]);
  expect(
    gpuChoices(
      [{ name: "NVIDIA GeForce RTX 2060", vram: 6 }],
      () => "NVIDIA GeForce RTX 2060",
    ),
  ).toEqual([]);
  expect(gpuChoices([{ name, vram: 8 }], fallback)).toEqual([]);
  expect(gpuChoices([], () => "NVIDIA GeForce RTX 4060 Ti")).toEqual([]);
});

test("a missing or wrong VRAM value never picks even a unique desktop GPU", () => {
  for (const vram of [undefined, NaN, 0, 16, 25, -24]) {
    expect(detectRig({ gpus: [{ name, vram }] }).filter(Boolean)).toEqual([]);
  }
});

test.each([
  `${name} Laptop GPU`,
  `${name} Mobile`,
  `${name} Max-Q`,
  `${name}M`,
  `${name} Ti`,
  "NVIDIA GeForce RTX 40900",
  "ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Laptop GPU (0x2850) Direct3D11, D3D11)",
])("never maps %s to the desktop card", (gpu) => {
  expect(suggestions(gpu).some((p) => p.name === "RTX 4090")).toBe(false);
  expect(detectRig({ gpus: [{ name: gpu, vram: 24 }] })[2]).toBeNull();
});

test("hybrid laptop identifies the mobile CPU and Max-Q GPU without adding shared memory", () => {
  const gpu = "NVIDIA GeForce RTX 2060 with Max-Q Design";
  const rig = detectRig({
    cpu: "AMD Ryzen 9 4900HS with Radeon Graphics",
    ram: 15,
    threads: 16,
    gpus: [
      { name: gpu, vram: 6 },
      { name: "AMD Radeon(TM) Graphics", vram: 1 },
    ],
  });
  expect(rig[0]).toMatchObject({
    name: "AMD Ryzen 9 4900HS",
    ram: 15,
    cores: 8,
  });
  expect(rig[2]?.name).toMatch(/2060 Max-Q/);
  expect(rig.filter(Boolean)).toHaveLength(2);
  expect(detectRig({ gpus: [{ name: gpu, vram: 12 }] })[2]).toBeNull();
});

test("browser renderer gives a choice of VRAM variants for explicit confirmation", () => {
  const renderer =
    "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti (0x00002803) Direct3D11 vs_5_0 ps_5_0, D3D11)";
  expect(
    suggestions(renderer)
      .map((p) => p.vram)
      .sort(),
  ).toEqual([16, 8]);
  expect(detectRig({ gpus: [{ name: renderer, vram: 8 }] })[2]).toMatchObject({
    name: "RTX 4060 Ti 8GB",
    vram: 8,
  });
});

test("a mobile driver can identify a laptop GPU without a desktop match", () => {
  for (const vram of [4, 6]) {
    const rig = detectRig({
      gpus: [{ name: "NVIDIA GeForce RTX 3050 Laptop GPU", vram }],
    });
    expect(rig[2]).toMatchObject({ segment: "Laptop", vram });
  }
});

test("an explicit model suffix cannot be silently replaced by contradictory VRAM", () => {
  const name = "NVIDIA GeForce RTX 4060 Ti 8 GB";
  expect(suggestions(name).map((p) => p.vram)).toEqual([8]);
  expect(detectRig({ gpus: [{ name, vram: 16 }] })[2]).toBeNull();
});

test.each([
  ["NVIDIA GeForce GTX 1070", 8, "GTX 1070"],
  [
    "ANGLE (NVIDIA, NVIDIA GeForce GTX 1070 (0x1BA1) Direct3D11, D3D11)",
    8,
    "GTX 1070",
  ],
  ["GeForce GTX 1080 8 GB", 8, "GTX 1080"],
  ["NVIDIA GeForce RTX 2070", 8, "RTX 2070"],
  ["Quadro P5000", 16, "Quadro P5000"],
] as const)(
  "requires desktop confirmation for %s despite matching VRAM",
  (name, vram, desktop) => {
    expect(suggestions(name).map((p) => p.name)).toContain(desktop);
    expect(detectRig({ gpus: [{ name, vram }] })[2]).toBeNull();
  },
);

test("skipping a shared GPU name preserves exact matches including Ti suffixes", () => {
  const rig = detectRig({
    gpus: [
      { name: "NVIDIA GeForce GTX 1070", vram: 8 },
      { name: "NVIDIA GeForce GTX 1070 Ti", vram: 8 },
      { name: "NVIDIA GeForce RTX 2060", vram: 12 },
    ],
  });
  expect(rig.slice(2).map((p) => p?.name)).toEqual([
    "GTX 1070 Ti",
    "RTX 2060 12GB",
  ]);
});

test("local CPU uses measured RAM, GPU duplicates keep separate builder slots", () => {
  const rig = detectRig({
    ...workstation,
    gpus: Array(3).fill(workstation.gpus[0]),
  });
  expect(rig[0]).toMatchObject({
    name: "AMD Ryzen 9 7950X3D",
    ram: 64,
    channels: 2,
  });
  expect(rig[1]).toBeNull();
  expect(rig.slice(2).map((p) => p?.name)).toEqual([
    "RTX 4090",
    "RTX 4090",
    "RTX 4090",
  ]);
  expect(rig[2]).not.toBe(rig[3]);
  expect(detectRig({ cpu, gpus: [] })[0]).toBeNull();
});

test("unlisted CPU and unified memory count once without invented bandwidth", () => {
  const rig = detectRig({
    cpu: "Apple M4 Pro",
    threads: 12,
    ram: 48,
    gpus: [{ name: "Apple M4 Pro" }],
  });
  expect(rig.filter(Boolean)).toHaveLength(1);
  expect(rig[0]).toMatchObject({ name: "Apple M4 Pro", type: "CPU", ram: 48 });
  expect(rig[0]?.memorySpeed).toBeUndefined();
});

test("local fragment accepts bounded facts only, ignoring supplied Part fields", () => {
  const hash = (input: unknown) =>
    "#detect=" + encodeURIComponent(JSON.stringify(input));
  const payload = {
    ...workstation,
    price: 90,
    gpus: [{ name, vram: 24, source: "evil", bandwidth: 7 }],
  };
  expect(readDetection(hash(payload), "127.0.0.1")).toEqual(workstation);
  expect(readDetection(hash(payload), "example.org")).toBeNull();
  for (const fragment of [
    "#other=1",
    "#detect=%",
    hash({}),
    hash(null),
    hash({ ...workstation, ram: -1 }),
    hash({ gpus: [{ name, vram: "24" }] }),
    hash({ gpus: [null] }),
    hash({ gpus: Array(500).fill({ name }) }),
    hash({ gpus: [{ name: "X".repeat(500) }] }),
  ])
    expect(readDetection(fragment, "localhost")).toBeNull();
});
