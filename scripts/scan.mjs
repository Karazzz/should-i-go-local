import { readFile, writeFile } from "node:fs/promises";
import { fetchModel } from "../src/hub/import.ts";
import { candidates } from "./distribution.mjs";

// This script writes only in an explicit proposal run. Review release dates and
// the named conversion before merging. Never infer release from creation.
const path = "src/data/models.json";
const original = await readFile(path, "utf8");
const catalog = JSON.parse(original);
const authors = [...new Set(catalog.map((m) => m.repo.split("/")[0]))];
const proposals = [];
let feeds = 0;
for (const author of authors) {
  try {
    const url = new URL("https://huggingface.co/api/models");
    url.search = new URLSearchParams({
      author,
      sort: "createdAt",
      direction: "-1",
      limit: "20",
    });
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const ids = candidates(await response.json(), author, catalog);
    feeds++;
    for (const repo of ids.slice(0, 2)) {
      try {
        const model = await fetchModel(repo);
        if (
          !model.repoCreated ||
          model.repoCreated > new Date().toISOString().slice(0, 10)
        )
          continue;
        if (proposals.some((m) => m.repo.toLowerCase() === repo.toLowerCase()))
          continue;
        proposals.push(model);
      } catch (e) {
        console.warn("Skipped", repo, e.code ?? "unavailable");
      }
    }
  } catch (e) {
    console.warn(author, e.message);
  }
}
if (!feeds) throw new Error("No publisher feeds accessible");
console.table(
  proposals.map(({ repo, repoCreated, q4Source, weights }) => ({
    repo,
    repoCreated,
    q4Source,
    weights,
  })),
);
if (proposals.length && process.argv.includes("--propose")) {
  const rows = JSON.stringify(proposals, null, 2).slice(1, -1).trimEnd();
  await writeFile(
    path,
    original.trimEnd().slice(0, -1).trimEnd() + "," + rows + "\n]\n",
  );
  const sources = proposals.map(
    (m) =>
      `- [${m.repo}](https://huggingface.co/${m.repo}) · [config](https://huggingface.co/${m.configRepo}/blob/main/config.json) · ${m.weights} GB Q4 (${m.ggufFile ?? "estimated from parameter count"}) · ${m.repoCreated} (repository created)`,
  );
  await writeFile(
    "docs/model-sources.md",
    "\n\n### Automated discovery · verify release and quantization before merging\n\n" +
      sources.join("\n") +
      "\n",
    { flag: "a" },
  );
}
