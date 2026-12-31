import { copyFileSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { models, hardware, estimate } from "../lib/index.mjs";
import { reports } from "./distribution.mjs";
for (const file of [
  "THIRD_PARTY.md",
  "LICENSE",
  "LICENSES/AGPL-3.0.txt",
  "src/data/processors.json",
  "scripts/collect-cpu.py",
]) {
  mkdirSync(dirname(`dist/${file}`), { recursive: true });
  copyFileSync(file, `dist/${file}`);
}
mkdirSync("dist/docs", { recursive: true });
for (const file of [
  "gpu-sources",
  "cpu-sources",
  "techpowerup-sources",
  "model-sources",
  "model-releases",
  "photo-sources",
])
  copyFileSync(`docs/${file}.md`, `dist/docs/${file}.md`);
for (const [path, html] of reports(
  models,
  hardware,
  estimate,
  readFileSync("dist/index.html", "utf8"),
)) {
  mkdirSync(dirname(`dist/${path}`), { recursive: true });
  writeFileSync(`dist/${path}`, html);
}
console.log(`Wrote ${models.length} compatibility reports to dist/reports/`);
