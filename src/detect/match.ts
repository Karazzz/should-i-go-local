import { hardware, type Part, type Rig } from "../setup/capacity.js";

export type Detection = {
  cpu?: string;
  ram?: number;
  threads?: number;
  gpus: { name: string; vram?: number }[];
};

function gpuKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^angle \([^,]+,\s*/, "")
    .replace(/\s+(?:\(0x[\da-f]+\)\s+)?direct3d\d+.*$/, "")
    .replace(/^(?:nvidia |amd |intel(?:\(r\))? )/, "")
    .replace(/^(?:geforce |radeon (?=rx ))/, "")
    .replace(/\s+\d+\s*gb$/, "")
    .replace(/[\s-]/g, "");
}

// These catalog variants share a driver name and VRAM size with a mobile
// GPU (e.g. GTX 1070: PCI IDs 1B81 and 1BA1). Keep manual choices available.
const sharedMobileNames = new Set([
  "GTX 1060 6 GB",
  "GTX 1070",
  "GTX 1080",
  "GTX 1660 Ti",
  "RTX 2060 6GB",
  "RTX 2070",
  "RTX 2070 SUPER",
  "RTX 2080",
  "RTX 2080 SUPER",
  "Quadro P1000",
  "Quadro P4000",
  "Quadro P5000",
  "Quadro RTX 4000",
  "Quadro RTX 5000",
]);

export function needsDesktopConfirmation(catalogName: string) {
  return sharedMobileNames.has(catalogName);
}

// Match whole product names, including variant suffixes. Never infer a desktop
// card from a mobile name or the first numeric substring of a renderer.
export function suggestions(renderer: string) {
  if (/laptop|mobile|notebook|max[- ]?q|mxm/i.test(renderer)) return [];
  const key = gpuKey(renderer);
  const size = renderer.match(/\s+(\d+)\s*gb\b/i)?.[1];
  return hardware.filter(
    (p) =>
      p.type === "GPU" &&
      gpuKey(p.name) === key &&
      (!size || Number(size) === p.vram),
  );
}

function processor({ cpu, ram, threads }: Detection): Part | null {
  if (!cpu || !ram) return null;
  const name = cpu
    .replace(/\((R|TM)\)/gi, "")
    .replace(/^\d+(?:st|nd|rd|th) Gen /i, "")
    .replace(/(?: \d+-Core Processor|(?: CPU)? @ .*)$/i, "")
    .trim();
  const part = hardware.find((p) => p.type === "CPU" && p.name === name);
  if (part) return { ...part, ram };
  // Capacity-only fallback, including Apple unified memory. No assumed DDR
  // speed, second memory pool, or rated power for unlisted processors.
  return {
    name,
    type: "CPU",
    brand: "Custom",
    ram,
    threads,
    owned: true,
    price: null,
    currency: "USD",
    watts: 0,
  };
}

export function detectRig(detection: Detection): Rig {
  const rig: Rig = [processor(detection), null];
  for (const { name, vram } of detection.gpus) {
    if (!vram) continue;
    const matches = suggestions(name).filter((p) => p.vram === vram);
    if (matches.length === 1 && !needsDesktopConfirmation(matches[0].name))
      rig.push({ ...matches[0] });
  }
  while (rig.length < 4) rig.push(null);
  return rig;
}

const label = (s: unknown) =>
  typeof s === "string" &&
  s.length <= 160 &&
  !!s.trim() &&
  !/[\p{Cc}]/u.test(s);
const optionalInt = (n: unknown, limit: number) =>
  n === undefined ||
  (typeof n === "number" && Number.isInteger(n) && n > 0 && n <= limit);

export function readDetection(
  hash: string,
  hostname: string,
): Detection | null {
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(hostname) ||
    !hash.startsWith("#detect=") ||
    hash.length > 16384
  )
    return null;
  try {
    const { cpu, ram, threads, gpus } = JSON.parse(
      decodeURIComponent(hash.slice(8)),
    );
    if (
      (cpu !== undefined && !label(cpu)) ||
      !optionalInt(ram, 262144) ||
      !optionalInt(threads, 65536) ||
      !Array.isArray(gpus) ||
      gpus.length > 32 ||
      !gpus.every((g) => label(g?.name) && optionalInt(g.vram, 4096))
    )
      return null;
    return {
      cpu,
      ram,
      threads,
      gpus: gpus.map(({ name, vram }) => ({ name, vram })),
    };
  } catch {
    return null;
  }
}
