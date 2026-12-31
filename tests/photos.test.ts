import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { hardware } from "../src/setup/capacity";

test("laptop parts use the drawing fallback; other parts keep local images", () => {
  const laptops = hardware.filter((p) => p.segment === "Laptop");
  expect(new Set(laptops.map((p) => p.type))).toEqual(new Set(["CPU", "GPU"]));
  for (const p of hardware) {
    if (p.segment === "Laptop") {
      expect(p.photo, p.name).toBeUndefined();
      expect(p.familyPhoto, p.name).toBe(false);
    } else expect(p.photo, p.name).toBeTruthy();
  }
});

test("shared board views disclose the family when capacity variants use one image", () => {
  for (const p of hardware.filter((c) =>
    /^Tesla (P100 PCIe|V100 SXM2)/.test(c.name),
  ))
    expect(p.familyPhoto, p.name).toBe(true);
});

test("hardware photos resolve locally and include WebP transparency and source records", () => {
  const manifest = "src/data/photos.json";
  expect(existsSync(manifest), "missing hardware photo manifest").toBe(true);
  const photos: Record<string, string> = JSON.parse(
    readFileSync(manifest, "utf8"),
  );
  for (const model of [
    "RTX 5070",
    "RTX 3060",
    "RTX 3090",
    "RTX 4090",
    "RTX 5090",
    "RTX A6000",
    "Radeon AI Pro R9700",
    "Quadro P4000",
    "Quadro T1000 MXM Type A",
    "Instinct MI350X",
    "Intel Xeon Platinum 8380",
    "H100 SXM",
    "A100 80GB PCIe",
    "RX 7900 XTX",
    "Arc B580",
    "AMD Ryzen 9 9950X",
    "AMD Ryzen Threadripper 7970X",
    "AMD EPYC 9654",
    "Intel Xeon 6980P",
    "Intel Core Ultra 9 285K",
  ]) {
    expect(photos[model], model).toBeTruthy();
  }
  const sources = readFileSync("docs/photo-sources.md", "utf8");
  const localPhotos = existsSync("public/hardware");
  for (const [name, url] of Object.entries(photos)) {
    expect(url, name).toMatch(/^\/hardware\/[a-z0-9-]+\.webp$/);
    expect(sources, name).toContain(url);
    if (!localPhotos) continue;
    const image = readFileSync(`public${url}`);
    expect(image.toString("ascii", 8, 16), name).toBe("WEBPVP8X");
    expect(image[20] & 0x10, name).toBe(0x10);
  }
});
