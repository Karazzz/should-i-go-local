import { formatContext } from "../src/setup/performance.ts";
const valid = (id) =>
  typeof id === "string" &&
  /^[\w][\w.-]{0,95}\/[\w][\w.-]{0,95}$/.test(id) &&
  !id.includes("..");
export function candidates(feed, author, models) {
  const known = new Set(models.map((m) => m.repo.toLowerCase()));
  const ids = feed
    .filter(
      (m) =>
        valid(m?.id) &&
        m.id.startsWith(`${author}/`) &&
        !m.private &&
        !m.gated &&
        !known.has(m.id.toLowerCase()) &&
        m.pipeline_tag === "text-generation" &&
        !/gguf|gptq|awq|mlx|adapter/i.test(m.id),
    )
    .map((m) => m.id);
  return [...new Set(ids)];
}
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const table = (headers, rows) =>
  `<div><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
export function reports(
  models,
  hardware,
  estimate,
  shell = '<div id="root"></div>',
) {
  // Keep the model pages readable without JavaScript and under Pages subpaths.
  function page(home, title, body) {
    return shell
      .replaceAll("./assets/", home + "assets/")
      .replace("<title>", () => `<title>${escape(title)} · `)
      .replace(
        '<div id="root"></div>',
        () =>
          `<div id="root"></div><noscript><main class="reference"><a href="${home}">← Should I Go Local?</a><h1>${escape(title)}</h1>${body}</main></noscript>`,
      );
  }
  const pages = new Map();
  const links = [];
  const gpus = hardware.filter((h) => h.type === "GPU");
  for (const model of [...models].sort((a, b) =>
    (b.release ?? "").localeCompare(a.release ?? ""),
  )) {
    if (!valid(model.repo)) throw new Error("Invalid report path");
    const rows = gpus
      .map((g) => ({ g, x: estimate([g], model) }))
      .filter(({ x }) => x.context > 0)
      .sort(
        (a, b) => b.x.quant - a.x.quant || (b.x.rate ?? 0) - (a.x.rate ?? 0),
      );
    const count = rows.filter(
      ({ x }) => x.quant === 4 && x.context >= 4096,
    ).length;
    const name = escape(model.name);
    pages.set(
      `reports/${model.repo}/badge.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="232" height="24" role="img" aria-label="Estimated Q4 fit at 4K: ${count}/${gpus.length} GPUs">
      <rect width="232" height="24" rx="5" fill="#163a32"/><path fill="#087552" d="M115 0H227Q232 0 232 5V19Q232 24 227 24H115Z"/>
      <g font-family="Verdana,sans-serif" font-size="12" text-anchor="middle" fill="white"><text x="57" y="16">Q4 fit · 4K ctx</text><text x="173" y="16">${count}/${gpus.length} GPUs</text></g></svg>`,
    );
    links.push(
      `<tr><td><a href="${model.repo}/">${name}</a></td><td>${escape(model.release ?? "—")}</td><td>${Math.ceil(model.weights * 100) / 100} GB</td><td>${count}</td></tr>`,
    );
    pages.set(
      `reports/${model.repo}/index.html`,
      page(
        "../../../",
        model.name,
        `
   <a href="../../">Quick reference</a> · <a href="https://huggingface.co/${model.repo}">${model.repo} ↗</a>
   ${table(
     ["GPU", "VRAM", "Quantization", "Max context", "Est. tok/s · 4K"],
     rows.map(
       ({ g, x }) =>
         `<tr><td>${escape(g.name)}</td><td>${g.vram} GB</td><td>Q${x.quant}</td><td>${formatContext(x.context)}</td><td>${x.speed?.join("–") ?? "—"}</td></tr>`,
     ),
   )}`,
      ),
    );
  }
  pages.set(
    "reports/index.html",
    page(
      "../",
      "Quick reference",
      table(["Model", "Release", "Q4", "Boards fitting Q4 / 4K"], links),
    ),
  );
  return pages;
}
