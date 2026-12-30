import { expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { hardware, models } from "../src/setup/capacity";
import { estimate } from "../src/setup/performance";
import { Language, locale } from "../src/ui";
import {
  parseBench,
  compatible,
  validateDatabase,
  contribution,
  community,
} from "../src/bench/results";
import { Bench } from "../src/bench/Bench";

const gpu = hardware.find((p) => p.name === "RTX 4090")!;
const cpu = hardware.find((p) => p.name === "AMD Ryzen 7 7800X3D")!;
const model = models.find((m) => m.repo === "Qwen/Qwen3-4B")!;
const x = estimate([gpu], model);
// Synthetic test fixtures in llama-bench -o json format, never distributed as measurements.
const tg = {
  build_commit: "abcdef12",
  build_number: 5163,
  cpu_info: "AMD Ryzen 7 7800X3D 8-Core Processor",
  gpu_info: "NVIDIA GeForce RTX 4090",
  backends: "CUDA",
  model_filename: "C:\\Users\\private\\Qwen3-4B-Q4_K_M.gguf",
  model_type: "qwen3 4B Q4_K - Medium",
  model_n_params: 4020000000,
  n_threads: 8,
  type_k: "f16",
  type_v: "f16",
  n_gpu_layers: -1,
  n_cpu_moe: 0,
  split_mode: "layer",
  no_kv_offload: false,
  devices: "auto",
  tensor_split: "0.00",
  tensor_buft_overrides: "none",
  embeddings: false,
  fit_target: 0,
  n_prompt: 0,
  n_gen: 128,
  n_depth: 4096,
  avg_ts: 123.456,
  test_time: "2026-01-02T03:04:05Z",
};
const pp = { ...tg, n_prompt: 512, n_gen: 0, avg_ts: 7000 };
const record = {
  framework: "llama.cpp",
  build: 5163,
  repo: "Qwen/Qwen3-4B",
  quant: "Q4_K_M",
  deployment: "single",
  devices: ["RTX 4090"],
  backend: "CUDA",
  threads: 8,
  depth: 4096,
  generated: 128,
  tokPerSec: 123.456,
};
const read = (overrides: object = {}) =>
  parseBench(JSON.stringify([{ ...tg, ...overrides }]))[0];

test("separates prefill, decode and combined tests, with no raw metadata retained", () => {
  const runs = parseBench(JSON.stringify([pp, tg, { ...tg, n_prompt: 10 }]));
  expect(runs.map((r) => [r.kind, r.rate])).toEqual([
    ["pp", 7000],
    ["tg", 123.456],
    ["pg", 123.456],
  ]);
  expect(runs.map((r) => contribution(r, x, [gpu]))).toEqual([
    null,
    record,
    null,
  ]);
  expect(JSON.stringify(runs)).not.toMatch(
    /private|\.gguf|abcdef12|test_time|7800X3D/,
  );
});

test("export only keeps allowlisted fields, independent of prices or raw JSON extras", () => {
  const run = read({
    user: "private",
    filename: "/home/private",
    source: "secret",
  });
  expect(contribution(run, x, [{ ...gpu, price: 999, owned: false }])).toEqual(
    record,
  );
});

test.each([
  { model_filename: "/Qwen3-4B/private-Qwen3-4B-Q4_K_M.gguf" },
  { model_filename: "Qwen3-14B-Q4_K_M.gguf" },
  { model_filename: "Qwen3-4B-Instruct-2507-Q4_K_M.gguf" },
  { model_filename: "Qwen3-4B-Q8_0.gguf" },
  { model_type: "qwen3 4B Q8_0" },
  { model_type: "llama 4B Q4_K - Medium" },
  { model_type: "qwen3 14B Q4_K - Medium" },
  { model_n_params: 7000000000 },
  { gpu_info: "NVIDIA GeForce RTX 4090 Laptop GPU" },
  { gpu_info: "NVIDIA GeForce RTX 4090, NVIDIA GeForce RTX 4090" },
  { gpu_info: "" },
  { backends: "CPU" },
  { backends: "ROCm" },
  { n_gpu_layers: 8 },
  { n_cpu_moe: 1 },
  { devices: "none" },
  { no_kv_offload: true },
  { tensor_buft_overrides: "ffn=CPU" },
  { fit_target: 20 },
  { fit_min_ctx: 131072 },
  { type_k: "q4_0" },
  { embeddings: true },
  { n_depth: 0 },
  { n_depth: undefined },
  { n_gen: 64 },
  { build_number: "secret" },
])("unverified row stays local: %j", (change) => {
  const run = read(change);
  expect(run.rate).toBe(123.456);
  expect(contribution(run, x, [gpu])).toBeNull();
});

test("selection changes cannot relabel imported or community results", () => {
  const data = validateDatabase([record]);
  expect(compatible(data, x, [gpu])).toEqual([record]);
  for (const other of [
    estimate([gpu], model, { users: 2 }),
    estimate(
      [gpu],
      models.find((m) => m.repo === "Qwen/Qwen3-8B")!,
    ),
    estimate([gpu, cpu], model, { deployment: "offload" }),
    { ...x, quant: 3 as const },
    { ...x, context: 0 },
  ]) {
    expect(compatible(data, other, [gpu])).toEqual([]);
    expect(contribution(read(), other, [gpu])).toBeNull();
  }
  expect(compatible(data, x, [{ ...gpu, vram: 12 }])).toEqual([]);
  expect(
    compatible(data, x, [hardware.find((p) => p.name === "RTX 4080")!]),
  ).toEqual([]);
});

test.each([
  { brand: "Custom", bandwidth: 0.001 },
  { brand: "自定义" },
  { bandwidth: 0.001 },
])("custom GPU matching a catalog name and VRAM stays local: %j", (change) => {
  const parts = [{ ...gpu, ...change }];
  const setup = estimate(parts, model);
  expect(contribution(read(), setup, parts)).toBeNull();
  expect(compatible(validateDatabase([record]), setup, parts)).toEqual([]);
});

test("explicitly disabled memory fitting allows a verified GPU run", () => {
  expect(contribution(read({ fit_min_ctx: 0 }), x, [gpu])).toEqual(record);
});

test("a manually selected desktop cannot disambiguate a shared mobile GPU name", () => {
  const parts = [hardware.find((p) => p.name === "GTX 1070")!];
  const run = read({ gpu_info: "NVIDIA GeForce GTX 1070" });
  expect(run.rate).toBe(123.456);
  expect(contribution(run, estimate(parts, model), parts)).toBeNull();
});

test("the database rejects shared mobile names even in a split", () => {
  expect(() =>
    validateDatabase([
      {
        ...record,
        deployment: "split",
        devices: ["RTX 4090", "GTX 1070"],
      },
    ]),
  ).toThrow();
});

test("split requires all reported cards, including duplicate devices, and layer split", () => {
  const parts = [gpu, gpu];
  const split = estimate(parts, model, { deployment: "split" });
  const gpu_info = `${tg.gpu_info}, ${tg.gpu_info}`;
  expect(contribution(read({ gpu_info }), split, parts)).toMatchObject({
    deployment: "split",
    devices: ["RTX 4090", "RTX 4090"],
  });
  expect(contribution(read(), split, parts)).toBeNull();
  expect(
    contribution(read({ gpu_info, split_mode: "none" }), split, parts),
  ).toBeNull();
  expect(
    contribution(read({ gpu_info, devices: "CUDA0" }), split, parts),
  ).toBeNull();
});

test("does not assume a VRAM variant from an ambiguous graphics name", () => {
  for (const name of ["RTX 3060", "RTX 4060 Ti", "RTX 5060 Ti", "RTX 3080"]) {
    const parts = [hardware.find((p) => p.name === name)!];
    const run = read({ gpu_info: `NVIDIA GeForce ${name}` });
    expect(contribution(run, estimate(parts, model), parts)).toBeNull();
  }
});

test("explicit framework or concurrency conflicts prevent promotion", () => {
  for (const change of [
    { framework: "vllm" },
    { n_parallel: 2 },
    { users: 2 },
  ]) {
    expect(contribution(read(change), x, [gpu])).toBeNull();
  }
});

test("a catalogued model with a different quantization variant keeps its provenance", () => {
  const llama = models.find(
    (m) => m.repo === "meta-llama/Llama-3.1-8B-Instruct",
  )!;
  const run = read({
    model_filename: "/home/private/llama-3.1-8b-instruct.Q4_0.gguf",
    model_type: "llama 8B mostly Q4_0",
    model_n_params: 8030261248,
  });
  expect(contribution(run, estimate([gpu], llama), [gpu])).toMatchObject({
    repo: "meta-llama/Llama-3.1-8B-Instruct",
    quant: "Q4_0",
  });
  expect(contribution(run, x, [gpu])).toBeNull();
});

test("explicit CPU runs match the processor even if the GPU backend is installed", () => {
  const setup = estimate([cpu], model);
  const args = { n_gpu_layers: 0, devices: "none" };
  expect(contribution(read(args), setup, [cpu])).toMatchObject({
    deployment: "cpu",
    devices: ["AMD Ryzen 7 7800X3D"],
    backend: "CPU",
  });
  expect(
    contribution(read({ ...args, cpu_info: "AMD Ryzen 9 9950X" }), setup, [
      cpu,
    ]),
  ).toBeNull();
  expect(contribution(read(args), x, [gpu])).toBeNull();
  expect(contribution(read(args), setup, [{ ...cpu, ram: 64 }])).not.toBeNull();
  expect(
    contribution(read(args), setup, [{ ...cpu, brand: "Custom" }]),
  ).toBeNull();
});

test("rejects malformed or oversized input without echoing its content", () => {
  for (const text of [
    "private",
    "[]",
    "{}",
    "[null]",
    "[{}]",
    `[${" ".repeat(2_000_000)}]`,
    ...[
      { avg_ts: "2" },
      { avg_ts: -1 },
      { n_prompt: -1 },
      { n_gen: 0 },
      { n_gen: 1.5 },
      { n_depth: -1 },
    ].map((c) => JSON.stringify([{ ...tg, ...c }])),
  ])
    expect(() => parseBench(text)).toThrow(/^Invalid llama-bench JSON$/);
});

test("database rejects unknown keys, non-catalog data and inconsistent measurements", () => {
  for (const change of [
    { filename: "private" },
    { framework: "other" },
    { build: 0 },
    { repo: "private/model" },
    { devices: ["RTX 4090", "RTX 4090"] },
    { devices: ["private"] },
    { deployment: "cpu" },
    { deployment: "split" },
    { backend: "ROCm" },
    { depth: 0 },
    { generated: 0 },
    { quant: "Q4_custom" },
    { tokPerSec: NaN },
    { tokPerSec: Infinity },
    { tokPerSec: 0 },
    { threads: -1 },
  ])
    expect(() => validateDatabase([{ ...record, ...change }])).toThrow();
  expect(() => validateDatabase([record, record])).toThrow();
  expect(() => validateDatabase({})).toThrow();
});

test("checked-in community database passes validation", () => {
  expect(validateDatabase(community)).toEqual(community);
});

test("shows the matching community device, measured rate and difference vs estimate", () => {
  const snapshot = community.slice();
  try {
    community.splice(
      0,
      community.length,
      ...validateDatabase([
        record,
        { ...record, devices: ["RTX 4080"], tokPerSec: 98.76 },
      ]),
    );
    const html = renderToStaticMarkup(
      createElement(Bench, {
        estimate: { ...x, rate: 100, speed: [70, 130] },
        parts: [gpu],
      }),
    );
    expect(html).toContain("RTX 4090");
    expect(html).toContain("123.46 tok/s");
    expect(html).toContain("+23%");
    expect(html).not.toContain("98.76");
  } finally {
    community.splice(0, community.length, ...snapshot);
  }
});

test("collapsed import is localized and has no contribution download by default", () => {
  for (const zh of [false, true]) {
    const html = renderToStaticMarkup(
      createElement(
        Language.Provider,
        { value: locale(zh) },
        createElement(Bench, { estimate: x, parts: [gpu] }),
      ),
    );
    expect(html).toContain(zh ? "实测" : "Benchmark");
    expect(html).toContain('type="file"');
    expect(html).not.toMatch(/<details[^>]* open|download=/);
  }
});
