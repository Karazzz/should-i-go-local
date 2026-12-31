import {
  hardware,
  models,
  partColor,
  type Rig,
  type Part,
} from "../setup/capacity";
import {
  gradeTitles,
  formatContext,
  userCounts,
  type Deployment,
  type Estimate,
  type Users,
} from "../setup/performance";

const modes: Deployment[] = ["single", "split", "cpu", "offload", "expert"];
const maxSlots = 128;
export const validRepo = (s: unknown): s is string =>
  typeof s === "string" &&
  /^[\w][\w.-]{0,95}\/[\w][\w.-]{0,95}$/.test(s) &&
  !s.includes("..");
export type Snapshot = {
  rig: Rig;
  repo?: string;
  deployment?: Deployment;
  users: Users;
};
const catalogPart = (p: Part) =>
  hardware.find(
    (h) => h.name === p.name && h.type === p.type && h.brand === p.brand,
  );

// Only put public fields into the fragment. In particular, leave out free text,
// local prices, purchase status, URLs and all data from detection/benchmarks.
function slot(p: Part | null) {
  if (!p) return null;
  const name = catalogPart(p)?.name;
  if (p.type === "GPU")
    return name ?? [null, p.watts, p.vram, p.bandwidth ?? 0];
  return [
    name ?? null,
    p.ram,
    p.memorySpeed,
    p.channels,
    ...(name ? [] : [p.watts, p.cores, p.threads]),
  ];
}
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw new Error("Invalid build");
}
function number(n: unknown, max: number, min = 1) {
  requireValid(
    typeof n === "number" && Number.isFinite(n) && n >= min && n <= max,
  );
  return n;
}
const optional = (n: unknown, max: number) =>
  n == null ? undefined : number(n, max);
function restore(value: unknown, i: number): Part | null {
  if (value === null) return null;
  const type = i < 2 ? "CPU" : "GPU";
  const data = Array.isArray(value) ? value : [value];
  const [name, a, b, c, w, cores, threads] = data;
  const custom: Part = {
    name: `Custom ${type}`,
    type,
    brand: "Custom",
    owned: true,
    price: null,
    currency: "USD",
    watts: 0,
  };
  const known = hardware.find((h) => h.name === name && h.type === type);
  requireValid(known || name === null);
  if (type === "GPU") {
    if (known) return { ...known };
    return {
      ...custom,
      watts: number(a, 10000, 0),
      vram: number(b, 4096),
      bandwidth: number(c, 1e8, 0),
    };
  }
  const cpu = known ?? {
    ...custom,
    watts: number(w, 10000, 0),
    cores: optional(cores, 1e12),
    threads: optional(threads, 1e12),
    avx2: true,
  };
  return {
    ...cpu,
    ram: optional(a, 262144),
    memorySpeed: optional(b, 50000),
    channels: optional(c, 64),
  };
}
function clean(base: string) {
  const u = new URL(base);
  u.search = u.hash = "";
  return u.href;
}
export function modelUrl(base: string, repo: string) {
  requireValid(validRepo(repo));
  return `${clean(base)}?model=${repo}`;
}
export function buildUrl(base: string, rig: Rig, x?: Estimate) {
  const json = JSON.stringify({
    v: 1,
    slots: rig.map(slot),
    repo: x?.model.repo,
    deployment: x?.deployment,
    users: x?.users ?? 1,
  });
  const data = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const url = clean(base) + "#build=" + data;
  requireValid(readBuild(url));
  return url;
}
export function readBuild(url: string): Snapshot | null {
  try {
    const hash = new URL(url).hash;
    if (!hash.startsWith("#build=") || hash.length > 16000) return null;
    const raw = atob(hash.slice(7).replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))),
    );
    requireValid(
      data.v === 1 &&
        Array.isArray(data.slots) &&
        data.slots.length >= 3 &&
        data.slots.length <= maxSlots,
    );
    requireValid(
      userCounts.includes(data.users) &&
        (!data.deployment || modes.includes(data.deployment)),
    );
    requireValid(data.repo === undefined || validRepo(data.repo));
    const rig: Rig = data.slots.map(restore);
    requireValid(rig.some(Boolean));
    return {
      rig,
      repo: data.repo,
      users: data.users,
      deployment: data.deployment || undefined,
    };
  } catch {
    return null;
  }
}
export function badge(url: string) {
  const target = new URL(url);
  const repo = target.searchParams.get("model");
  if (target.protocol === "https:" && models.some((m) => m.repo === repo)) {
    const image = new URL(`reports/${repo}/badge.svg`, target);
    return `[![Check GPU compatibility](${image.href})](${url})`;
  }
  return `[Check hardware](${url})`;
}
const xml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
function computer(parts: Part[]) {
  const cpus = parts.filter((p) => p.type === "CPU");
  const gpus = parts.filter((p) => p.type === "GPU");
  const rows = Math.min(4, gpus.length);
  const height = rows > 2 ? 128 / rows : 48;
  return `<g transform="translate(785 40)" aria-label="PC">
    <defs>
      <g id="fan">
        <circle r="31" fill="#112b28" stroke="#83e7bd" stroke-width="3"/>
        ${Array.from({ length: 7 }, (_, i) => `<path d="M0 0 Q-18 -12 -6 -25 Q8 -30 0 0" fill="#63a997" transform="rotate(${(i * 360) / 7})"/>`).join("")}
        <circle r="7" fill="#baffdb"/>
      </g>
    </defs>
    <ellipse cx="183" cy="332" rx="162" ry="17" fill="#041c1b" opacity=".65"/>
    <path d="M40 310v20h31v-20m162 0v20h31v-20" fill="#051715"/>
    <path d="M20 44l78-36h252l-78 36z" fill="#637e76" stroke="#95b5a8" stroke-width="2"/>
    <path d="M53 37l46-21h148l-46 21z" fill="#284640"/>
    <path d="M272 44l78-36v273l-78 38z" fill="#233e39" stroke="#78988e" stroke-width="2"/>
    <g transform="matrix(.88 -.41 0 1 311 78)">
      <use href="#fan"/><use href="#fan" y="84"/><use href="#fan" y="168"/>
    </g>
    <rect x="20" y="44" width="252" height="275" rx="7" fill="#243c36" stroke="#89a99f" stroke-width="2"/>
    <rect x="31" y="55" width="230" height="252" rx="4" fill="#0c201e" stroke="#536f64"/>
    <use href="#fan" x="76" y="102"/>
    <path d="M116 68h135v68H116z" fill="#29493f"/>
    <path d="M229 72v58m11-58v58" stroke="#93c6a4" stroke-width="6"/>
    ${cpus
      .slice(0, 2)
      .map(
        (
          p,
          i,
        ) => `<g aria-label="CPU ${i + 1}" transform="translate(${(cpus.length === 1 ? 148 : 121) + i * 51} 78)">
      <rect width="45" height="45" rx="6" fill="${partColor(p)}" stroke="#c2eed9" stroke-width="2"/>
      <text x="22.5" y="28" text-anchor="middle" fill="white" font-size="15">CPU</text>
    </g>`,
      )
      .join("")}
    ${gpus
      .slice(0, rows)
      .map(
        (
          p,
          i,
        ) => `<g aria-label="GPU ${i + 1}" transform="translate(42 ${148 + (128 - rows * height) / 2 + i * height})">
      <rect width="208" height="${height - 5}" rx="5" fill="${partColor(p)}" stroke="#afdec6"/>
      <g transform="translate(0 ${(height - 5) / 2})">
        <use href="#fan" transform="translate(23 0) scale(.34)"/>
        <use href="#fan" transform="translate(185 0) scale(.34)"/>
        <text x="104" y="6" fill="white" text-anchor="middle" font-size="16">${gpus.length > rows && i === rows - 1 ? `+${gpus.length - rows + 1} GPUs` : `${p.vram ?? "—"} GB`}</text>
      </g>
    </g>`,
      )
      .join("")}
    <path d="M43 289h144" stroke="#415c54" stroke-width="7"/>
    <circle cx="239" cy="289" r="4" fill="#a2facf"/>
  </g>`;
}
function cardData(parts: Part[], x: Estimate, zh: boolean) {
  const t = (en: string, cn: string) => (zh ? cn : en);
  const counts = new Map<string, number>();
  for (const p of parts) {
    const name = catalogPart(p)?.name ?? `Custom ${p.type}`;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const devices = Array.from(counts, ([name, count]) =>
    count > 1 ? `${count} × ${name}` : name,
  );
  const sum = (key: "vram" | "ram") =>
    parts.reduce((n, p) => n + (p[key] ?? 0), 0);
  const metrics = [
    [t("Total VRAM", "总显存"), `${sum("vram")} GB`],
    [t("System RAM", "系统内存"), sum("ram") ? `${sum("ram")} GB` : "—"],
    [t("Context per user", "每人上下文"), formatContext(x.context)],
    [
      t("Est. speed per user · 4K", "每人预计速度 · 4K"),
      x.speed ? `${x.speed.join("–")} tok/s` : "—",
    ],
  ];
  const users = `${x.users} ${t(x.users === 1 ? "user" : "users", "人")}`;
  return { devices, metrics, users, t };
}

export function cardHtml(parts: Part[], x: Estimate, zh = false) {
  const { devices, metrics, users, t } = cardData(parts, x, zh);
  const deployment = {
    single: t("Single GPU", "单卡推理"),
    split: t("Multi-GPU split", "跨卡切分"),
    cpu: t("CPU only", "纯 CPU"),
    offload: t("RAM offload", "内存卸载"),
    expert: t("Expert offload", "专家卸载"),
  }[x.deployment];
  const rows = [
    [t("Hardware", "硬件"), devices.join(" + ")],
    [t("Model", "模型"), `${x.model.name} · Q${x.quant}`],
    [t("Deployment", "部署方式"), `${deployment} · ${users}`],
    ...metrics,
  ];
  // A blank line ends an HTML block in GitHub Markdown.
  const cell = (value: string) => xml(value.replace(/\s+/g, " "));
  const body = rows
    .map(
      ([label, value]) =>
        `    <tr style="border-top:1px solid #29584b"><th scope="row" style="padding:9px 16px;text-align:left;color:#bde6d6;font-weight:500">${cell(label)}</th><td style="padding:9px 16px;text-align:right;font-weight:600">${cell(value)}</td></tr>`,
    )
    .join("\n");
  return `<table style="width:100%;max-width:540px;border-collapse:collapse;border-radius:16px;overflow:hidden;overflow-wrap:anywhere;background:#092f29;color:#fff;font:15px/1.5 system-ui,sans-serif">
  <thead>
    <tr style="background:#16463a">
      <th style="padding:16px;text-align:left"><a href="https://github.com/Karazzz/should-i-go-local" style="color:#a2facf">Should I Go Local?</a></th>
      <th style="padding:16px;text-align:right;font-size:22px">${xml(gradeTitles[x.grade])}</th>
    </tr>
  </thead>
  <tbody>
${body}
  </tbody>
</table>`;
}

export function cardSvg(parts: Part[], x: Estimate, zh = false) {
  const { devices, metrics, users } = cardData(parts, x, zh);
  const detailSize = 28;
  const detailWidth = 716;
  const width = (s: string, size: number) =>
    [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.61) * size, 0);
  const lines: string[] = [];
  for (const device of devices) {
    const last = lines.length - 1;
    const next = last < 0 ? device : `${lines[last]} + ${device}`;
    if (last >= 0 && width(next, detailSize) <= detailWidth) {
      lines[last] = next;
    } else if (lines.length < 3) {
      lines.push(device);
    } else {
      lines[last] += " + …";
      break;
    }
  }
  function text(
    px: number,
    py: number,
    s: string,
    size: number,
    color: string,
    max: number,
  ) {
    return `<text x="${px}" y="${py}" font-size="${size}" fill="${color}" ${width(s, size) > max ? `textLength="${max}" lengthAdjust="spacingAndGlyphs"` : ""}>${xml(s)}</text>`;
  }
  const mint = "#a2facf",
    soft = "#a0c5bc";
  const name =
    x.model.name.length > 34 ? x.model.name.slice(0, 33) + "…" : x.model.name;
  const model = `${name} · Q${x.quant} · ${users} · ${x.deployment}`;
  const extra = Math.max(0, lines.length - 1);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
 <rect width="1200" height="630" rx="36" fill="#092f29"/>
 <g fill="none" stroke="#348470" opacity=".65">${Array.from({ length: 20 }, (_, i) => `<path d="M620 ${i * 10} Q800 ${350 - i * 10} 950 ${98 + i * 10} T1250 ${i * 14 + 100}"/>`).join("")}</g>
 <g font-family="Segoe UI, Arial, Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif" font-weight="600">
 ${text(60, 82, "SHOULD I GO LOCAL", 30, mint, 660)}
 ${text(55, 209, gradeTitles[x.grade], 102, "#fff", 700)}
 ${text(60, 291 - extra * 10, model, detailSize, mint, detailWidth)}
 ${lines.map((line, i) => text(60, 352 + (i - extra / 2) * 40, line, detailSize, "white", detailWidth)).join("")}
 ${computer(parts)}
 <rect x="55" y="417" width="1090" height="155" rx="20" fill="#16463a"/>
  ${metrics.map(([label, value], i) => text(82 + 269 * i, 470, label.toUpperCase(), 21, soft, 218) + text(82 + 269 * i, 534, value, 38, "white", 236)).join("")}
 </g></svg>`;
}
