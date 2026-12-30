import { hardware, models, type Rig, type Part } from "../setup/capacity";
import {
  gradeTitles,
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
export function badge(url: string, rig?: Rig, x?: Estimate) {
  const target = new URL(url);
  const repo = target.searchParams.get("model");
  if (
    !rig &&
    target.protocol === "https:" &&
    models.some((m) => m.repo === repo)
  ) {
    const image = new URL(`reports/${repo}/badge.svg`, target);
    return `[![Check GPU compatibility](${image.href})](${url})`;
  }
  const vram = rig?.reduce((n, p) => n + (p?.vram ?? 0), 0);
  const details = x
    ? `${x.grade.toUpperCase()} · Q${x.quant} · ${x.model.name}`
    : vram
      ? `${vram} GB VRAM`
      : "My build";
  const text = rig ? details : "Check hardware";
  const color =
    x?.grade === "no" ? "af4839" : x?.grade === "maybe" ? "906314" : "087552";
  const escaped = encodeURIComponent(
    text.replace(/-/g, "--").replace(/_/g, "__"),
  )
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
  return `[![Can I Go Local?](https://img.shields.io/badge/Local%20AI-${escaped}-${color}?style=flat-square)](${url})`;
}
const xml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
export function cardSvg(
  parts: Part[],
  x?: Estimate,
  credit = "Can I Go Local?",
  zh = false,
) {
  const t = (en: string, cn: string) => (zh ? cn : en);
  const counts = new Map<string, number>();
  for (const p of parts) {
    const name = catalogPart(p)?.name ?? `Custom ${p.type}`;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const devices = [...counts]
    .map(([n, c]) => (c > 1 ? `${c} × ${n}` : n))
    .join("  +  ");
  const sum = (key: "vram" | "ram") =>
    parts.reduce((n, p) => n + (p[key] ?? 0), 0);
  const metrics = [
    [t("TOTAL VRAM", "总显存"), `${sum("vram")} GB`],
    [t("SYSTEM RAM", "系统内存"), sum("ram") ? `${sum("ram")} GB` : "—"],
    [
      t("CONTEXT / USER", "每人上下文"),
      x ? `${Math.floor(x.context / 1024)}K` : "—",
    ],
    [t("TOK/S PER USER", "每人生成速度"), x?.speed ? x.speed.join("–") : "—"],
  ];
  function text(
    px: number,
    py: number,
    s: string,
    size: number,
    color: string,
    max: number,
  ) {
    const width = [...s].reduce(
      (n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.61) * size,
      0,
    );
    return `<text x="${px}" y="${py}" font-size="${size}" fill="${color}" ${width > max ? `textLength="${max}" lengthAdjust="spacingAndGlyphs"` : ""}>${xml(s)}</text>`;
  }
  const mint = "#a2facf",
    soft = "#a0c5bc";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
 <rect width="1200" height="630" rx="36" fill="#092f29"/>
 <g fill="none" stroke="#348470" opacity=".65">${Array.from({ length: 20 }, (_, i) => `<path d="M620 ${i * 10} Q800 ${350 - i * 10} 950 ${98 + i * 10} T1250 ${i * 14 + 100}"/>`).join("")}</g>
 <g font-family="Segoe UI, Arial, Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif" font-weight="600">
 ${text(60, 62, "CAN I GO LOCAL?   /   " + t("MY AI RIG", "我的 AI 主机"), 26, mint, 580)}
 ${text(56, 163, x ? gradeTitles[x.grade] : t("My build", "我的配置"), 86, "#fff", 730)}
 ${x ? text(60, 226, `/ Q${x.quant}`, 42, mint, 300) : ""}
 ${text(60, 282, x ? `${x.model.name}   ·   ${x.users} ${t(x.users === 1 ? "user" : "users", "人")}   ·   ${x.deployment}` : t("Try a model on this rig", "试试这台机器能跑什么模型"), 34, mint, 1070)}
 ${text(60, 330, devices.length > 84 ? devices.slice(0, 82) + "…" : devices, 29, "white", 1070)}
 <rect x="55" y="372" width="1090" height="140" rx="20" fill="#16463a"/>
 ${metrics.map(([label, value], i) => text(82 + 269 * i, 421, label, 21, soft, 218) + text(82 + 269 * i, 478, value, 38, "white", 236)).join("")}
 ${text(60, 580, t("ESTIMATE  ·  4K speed", "估算结果  ·  4K 速度"), 22, soft, 380)}
 ${text(500, 580, credit, 24, mint, 625)}
 </g></svg>`;
}
