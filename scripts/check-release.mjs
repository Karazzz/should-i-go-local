import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { models, hardware, estimate, recommend } from "../lib/index.mjs";
const read = (path) => readFileSync(path, "utf8");
assert(!existsSync("dist/hardware"), "Public builds must omit vendor photos");
assert.match(read("dist/index.html"), /src="\.\/assets\//);
for (const source of ["gpu", "cpu", "model", "techpowerup"])
  assert(existsSync(`dist/docs/${source}-sources.md`));
for (const file of [
  "LICENSES/AGPL-3.0.txt",
  "src/data/processors.json",
  "scripts/collect-cpu.py",
])
  assert.equal(read(`dist/${file}`), read(file), `Missing or stale ${file}`);
for (const m of models) {
  assert.match(read(`dist/reports/${m.repo}/badge.svg`), /Estimated Q4 fit/);
  assert(
    read(`dist/reports/${m.repo}/index.html`).includes('src="../../../assets/'),
  );
}
const parts = [hardware.find((p) => p.name === "RTX 3090")];
assert(estimate(parts, models[0]).context > 0);
assert(recommend(parts, models).length > 0);
assert.match(
  execFileSync(process.execPath, ["lib/cli.mjs", "--help"], {
    encoding: "utf8",
  }),
  /--detect/,
);
console.log(`Portable UI, ${models.length} reports, CLI and library verified.`);
