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
function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · Can I Go Local?</title>
<style>body{font:16px/1.6 system-ui;color:#14362c;background:#f5f6f3;margin:4vw auto;padding:0 4vw;max-width:980px}a{color:#087552;text-decoration-thickness:1px;text-underline-offset:3px}h1{font-size:clamp(26px,5vw,46px);line-height:1.1;letter-spacing:-.04em;overflow-wrap:anywhere}strong{letter-spacing:.1em;font-size:13px}table{border-collapse:collapse;width:100%;background:white}th,td{text-align:left;padding:.65rem;border-bottom:1px solid #d9e6dc}th{background:#d6eee3}tr:hover{background:#edfaf2}div{overflow:auto;margin-top:1rem}input{padding:.75rem;border:1px solid #6f998c;border-radius:10px;font:inherit;max-width:90%}.cta{display:inline-block;padding:.6rem 1rem;border-radius:9px;background:#087552;color:white;text-decoration:none}</style></head>
<body><strong>CAN I GO LOCAL? &nbsp; / &nbsp; GPU REPORTS</strong><h1>${escape(title)}</h1>${body}
<script>document.querySelector('input').oninput=e=>{for(const row of document.querySelectorAll('tbody tr'))row.hidden=!row.textContent.toLowerCase().includes(e.target.value.toLowerCase())}</script></body></html>`;
}
const table = (headers, rows) =>
  `<div><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
export function reports(models, hardware, estimate) {
  const pages = new Map();
  const links = [];
  const gpus = hardware.filter((h) => h.type === "GPU");
  for (const model of [...models].sort((a, b) =>
    (b.release ?? "").localeCompare(a.release ?? ""),
  )) {
    if (!valid(model.repo)) throw new Error("Invalid report path");
    const rows = gpus
      .map((g) => ({ g, x: estimate([g], model) }))
      .sort(
        (a, b) => b.x.quant - a.x.quant || (b.x.rate ?? 0) - (a.x.rate ?? 0),
      );
    const count = rows.filter(
      ({ x }) => x.quant === 4 && x.context >= 4096,
    ).length;
    const name = escape(model.name);
    pages.set(
      `reports/${model.repo}/badge.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="232" height="24" role="img" aria-label="Estimated Q4 fit at 4K: ${count}/${rows.length} GPUs">
      <rect width="232" height="24" rx="5" fill="#163a32"/><path fill="#087552" d="M115 0H227Q232 0 232 5V19Q232 24 227 24H115Z"/>
      <g font-family="Verdana,sans-serif" font-size="12" text-anchor="middle" fill="white"><text x="57" y="16">Q4 fit · 4K ctx</text><text x="173" y="16">${count}/${rows.length} GPUs</text></g></svg>`,
    );
    links.push(
      `<tr><td><a href="${model.repo}/">${name}</a></td><td>${escape(model.release ?? "—")}</td><td>${model.weights} GB</td><td>${count}</td></tr>`,
    );
    pages.set(
      `reports/${model.repo}/index.html`,
      page(
        `Which GPUs can run ${model.name}?`,
        `
   <a href="../../">All models / 所有模型</a> · <a href="https://huggingface.co/${model.repo}">${model.repo} ↗</a>
   <p><img src="badge.svg" alt="Estimated Q4 fit for ${count} of ${rows.length} GPUs"></p>
   <p>${count} of ${rows.length} boards have room for Q4 at 4K. Estimates for one board, one user. Speed is a bandwidth projection at 4K. Runtime support, quality and actual throughput require testing.</p>
   <p>单卡单人估算，速度按 4K 上下文计算。容量足够不代表软件兼容或实测性能。</p>
   <p><a class="cta" href="../../../?model=${model.repo}">Test my build / 测试我的配置 →</a></p><input type="search" aria-label="Filter GPUs" placeholder="GPU · e.g. RTX 3090">
   ${table(
     ["GPU", "VRAM", "Fit / 量化", "Max context", "Est. tok/s"],
     rows.map(
       ({ g, x }) =>
         `<tr><td>${escape(g.name)}</td><td>${g.vram} GB</td><td>${x.context ? `Q${x.quant}` : "Does not fit"}</td><td>${x.context ? Math.floor(x.context / 1024) + "K" : "—"}</td><td>${x.speed?.join("–") ?? "—"}</td></tr>`,
     ),
   )}`,
      ),
    );
  }
  pages.set(
    "reports/index.html",
    page(
      "Model compatibility / 模型兼容性",
      `<p><a href="../">← Can I Go Local?</a> · ${models.length} models · ${gpus.length} boards · Estimates / 估算</p><input type="search" placeholder="Find a model / 搜索模型" aria-label="Filter models">${table(["Model", "Release", "Q4", "Boards fitting Q4 / 4K"], links)}`,
    ),
  );
  return pages;
}
