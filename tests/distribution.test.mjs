import { test, expect } from "vitest";
import { hardware, models } from "../src/setup/capacity";
import { estimate } from "../src/setup/performance";
import { reports, candidates } from "../scripts/distribution.mjs";

test("static reports use relative model links, distinguish no-fit and escape markup", () => {
  const pages = reports(
    [
      models[0],
      { ...models[0], name: "<big>", repo: "Test/large", weights: 8000 },
    ],
    hardware.filter((h) => h.name === "RTX 3090"),
    estimate,
  );
  expect(pages.get("reports/index.html")).toContain('href="Qwen/Qwen3-4B/"');
  const small = pages.get("reports/Qwen/Qwen3-4B/index.html");
  expect(pages.get("reports/Qwen/Qwen3-4B/badge.svg")).toContain("1/1 GPUs");
  expect(pages.get("reports/Test/large/badge.svg")).toContain("0/1 GPUs");
  expect(small).toContain('href="../../../"');
  expect(small).not.toContain("Test my build");
  expect(small).toContain("RTX 3090");
  expect(small).toContain("Q4");
  expect(small).toContain("tok/s");
  expect(pages.get("reports/Test/large/index.html")).not.toMatch(
    /Does not fit|RTX 3090/,
  );
  expect(pages.get("reports/index.html")).toContain("&lt;big&gt;");
  expect(() =>
    reports([{ ...models[0], repo: "../oops" }], [], estimate),
  ).toThrow();
});
test("model update scan limits candidates to new public text models from the requested publisher", () => {
  const entry = { id: "Qwen/Next", pipeline_tag: "text-generation" };
  const list = [
    entry,
    { ...entry, id: "Qwen/Qwen3-4B" },
    { ...entry, id: "X/Fake" },
    { ...entry, gated: true, id: "Qwen/Gated" },
    { ...entry, id: "Qwen/../wrong" },
    { ...entry, id: "Qwen/Other", pipeline_tag: "image-generation" },
    entry,
  ];
  expect(candidates(list, "Qwen", models)).toEqual(["Qwen/Next"]);
});
