// Refresh from the reviewed conversion trees. Only request metadata, never weights.
import { readFile, writeFile } from "node:fs/promises";
import { readVariants, selectVariants } from "../src/hub/import.ts";
import sources from "./quantization-sources.json" with { type: "json" };
import catalog from "../src/data/models.json" with { type: "json" };

const cache = process.env.HF_QUANT_METADATA;
async function variants(repo, id, sha) {
  let files;
  if (cache) {
    const row = JSON.parse(
      await readFile(`${cache}/files-${id.replace("/", "_")}.json`),
    );
    if (row.sha !== sha || row.repo !== repo || row.id !== id) throw Error(id);
    files = row.files;
  } else {
    const res = await fetch(
      `https://huggingface.co/api/models/${id}/revision/${sha}?blobs=true`,
      { signal: AbortSignal.timeout(30000) },
    );
    if (!res.ok) throw Error(`${id}: HTTP ${res.status}`);
    const data = await res.json();
    const bases = [data.cardData?.base_model].flat();
    if (
      data.sha !== sha ||
      data.private ||
      data.gated ||
      !bases.some(
        (base) =>
          base
            ?.replace("meta-llama/Meta-Llama-3.1-", "meta-llama/Llama-3.1-")
            .toLowerCase() === repo.toLowerCase(),
      )
    )
      throw Error(`Unverified source: ${id}`);
    files = data.siblings;
  }
  return readVariants(id, files);
}

const rows = [];
let count = 0;
for (const { repo } of catalog) {
  const files = (
    await Promise.all(
      Object.entries(sources[repo]).map(([id, sha]) => variants(repo, id, sha)),
    )
  ).flat();
  const selected = selectVariants(files);
  if (!selected.some((v) => v.bits === 4))
    throw Error(`Missing 4-bit file: ${repo}`);
  count += selected.length;
  rows.push(
    `  ${JSON.stringify(repo)}: [\n${selected.map((v) => `    ${JSON.stringify(v)}`).join(",\n")}\n  ]`,
  );
}
await writeFile("src/data/quantizations.json", `{\n${rows.join(",\n")}\n}\n`);
console.log(`${count} quantization groups for ${rows.length} models`);
