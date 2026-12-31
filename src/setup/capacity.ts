import graphics from "../data/graphics.json";
import photos from "../data/photos.json";
import familyPhotos from "../data/family-photos.json";
import references from "../data/techpowerup.json";
import processors from "../data/processors.json";
import catalog from "../data/models.json";
import inventory from "../data/quantizations.json";
import { convert, type Currency } from "../usage/summary.js";
export type Part = {
  name: string;
  brand: string;
  watts: number;
  price: number | null;
  currency: Currency;
  owned: boolean;
  type: "GPU" | "CPU";
  vram?: number;
  devices?: number;
  bandwidth?: number;
  dense?: string;
  pcie?: number;
  lanes?: number;
  link?: string;
  linkBandwidth?: number;
  avx2?: boolean;
  avx512?: boolean;
  sockets?: number;
  ram?: number;
  memorySpeed?: number;
  channels?: number;
  photo?: string;
  familyPhoto?: boolean;
  techPowerUp?: string;
  segment?: string;
  cores?: number;
  threads?: number;
  source?: string;
};
export type Rig = (Part | null)[];
const colors = new Map([
  ["AMD", "#9f3b34"],
  ["NVIDIA", "#427729"],
  ["Intel", "#156294"],
]);
export const partColor = (p: Part) => colors.get(p.brand) ?? "#574182";
export function category(p: Part) {
  if (p.segment) return p.segment;
  if (p.type === "CPU") {
    if (/Threadripper|Xeon W/i.test(p.name)) return "Workstation";
    if (/EPYC|Xeon/i.test(p.name)) return "Server";
    return "Desktop";
  }
  if (
    /Server Edition|Instinct|Tesla|^([ABHL]\d|T4$|GB\d)|V[67]\d\d$/.test(p.name)
  )
    return "Server";
  if (
    /Quadro|Radeon (AI )?Pro|Arc Pro|RTX (A|PRO)|Ada Generation|^T\d{3,}/.test(
      p.name,
    )
  )
    return "Workstation";
  return "Desktop";
}
export type Variant = {
  bits: number;
  format: string;
  gb: number;
  repo: string;
  file: string;
  alternatives?: string[];
};
export type Model = {
  name: string;
  repo: string;
  weights: number;
  context: number;
  layers: number;
  kvHeads: number;
  headDim?: number;
  active?: number;
  kvBytes?: number;
  year?: number;
  release?: string;
  hybrid?: boolean;
  diffusion?: boolean;
  lookup?: "Engram" | "n-gram";
  architecture?: string;
  variants?: Variant[];
};
const variants: Record<string, Variant[]> = inventory;
export const models = (catalog as Model[]).map((model) => {
  const files = variants[model.repo];
  return {
    ...model,
    weights: files?.find((v) => v.bits === 4)?.gb ?? model.weights,
    variants: files,
  };
});
const images: Record<string, string> = photos;
const familyImages = new Set(familyPhotos);
const links: Record<string, string> = references;
function productDetails(name: string) {
  return {
    photo: images[name],
    familyPhoto: familyImages.has(name),
    techPowerUp: links[name],
  };
}
// November 2026 Steam desktop survey, with local inference and workstation picks interleaved.
const featured = [
  "RTX 5070",
  "RTX 3060",
  "RTX 3090",
  "RTX 4090",
  "RTX 5090",
  "RTX 4060",
  "RTX 5060",
  "RTX 5060 Ti",
  "RTX 4060 Ti",
  "RTX 5070 Ti",
  "RTX 5080",
  "RX 9070 XT",
  "RTX A6000",
  "H100 SXM",
  "Arc B580",
  "RX 7900 XTX",
];
function priority(name: string) {
  const rank = featured.indexOf(name);
  return rank < 0 ? featured.length : rank;
}
export const hardware: Part[] = [
  ...[...graphics]
    .sort((a, b) => priority(a.name) - priority(b.name))
    .map((c) => ({
      ...c,
      ...productDetails(c.name),
      type: "GPU" as const,
      currency: "USD" as const,
      owned: true,
      price: null,
    })),
  ...processors
    .filter((c) => c.avx2)
    .map((c) => ({
      ...c,
      ...productDetails(c.name),
      ram: c.segment === "Laptop" ? undefined : 32,
      type: "CPU" as const,
      currency: "USD" as const,
      owned: true,
      price: null,
    })),
];
export const partPrice = (c: Part, to: Currency) =>
  c.price === null ? null : convert(c.price, c.currency, to);
export function upfront(parts: Part[], to: Currency) {
  let sum = 0;
  for (const c of parts) {
    if (c.owned) continue;
    const price = partPrice(c, to);
    if (price === null) return null;
    sum += price;
  }
  return sum;
}
export type Fit = "unknown" | "insufficient" | "single" | "split";
