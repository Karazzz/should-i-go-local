import { copyFileSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { models, hardware, estimate } from "../lib/index.mjs";
import { reports } from "./distribution.mjs";
copyFileSync("THIRD_PARTY.md", "dist/THIRD_PARTY.md");
copyFileSync("LICENSE", "dist/LICENSE");
mkdirSync("dist/docs", { recursive: true });
for (const file of [
  "gpu-sources",
  "cpu-sources",
  "techpowerup-sources",
  "model-sources",
  "model-releases",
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
