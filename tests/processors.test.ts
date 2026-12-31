import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { category, hardware } from "../src/setup/capacity";

const file = "src/data/processors.json";
const cpus: Record<string, unknown>[] = existsSync(file)
  ? JSON.parse(readFileSync(file, "utf8"))
  : [];

test("mobile CPUs keep their own power and ISA without assuming installed memory", () => {
  const laptops = hardware.filter(
    (p) => p.type === "CPU" && category(p) === "Laptop",
  );
  expect(laptops.find((p) => p.name === "AMD Ryzen 9 4900HS")).toMatchObject({
    cores: 8,
    threads: 16,
    watts: 35,
    avx512: false,
    memorySpeed: 3200,
    channels: 2,
  });
  expect(laptops.find((p) => p.name === "Intel Core i7-12700H")).toMatchObject({
    cores: 14,
    threads: 20,
    watts: 45,
    avx512: false,
  });
  for (const cpu of laptops) {
    expect(cpu.ram, cpu.name).toBeUndefined();
    expect(cpu.vram, cpu.name).toBeUndefined();
  }
  expect(hardware.find((p) => p.name === "AMD Ryzen 9 7950X")?.ram).toBe(32);
});

test("more desktop AVX2 choices include AM4, AM5 and LGA1700", () => {
  for (const name of [
    "AMD Ryzen 5 5600X3D",
    "AMD Ryzen 5 8500G",
    "Intel Core i5-12600KF",
    "Intel Core i3-12100",
  ])
    expect(cpus.find((c) => c.name === name)).toMatchObject({
      avx2: true,
      channels: 2,
    });
});

test("curated processors across all five families omit obscure and redundant variants", () => {
  expect(cpus.length).toBeGreaterThanOrEqual(145);
  expect(cpus.length).toBeLessThan(200);
  expect(cpus.some((c) => String(c.name).includes("1500X"))).toBe(false);
  const names = cpus.map(({ name }) =>
    String(name).toLowerCase().replace(/\s+/g, ""),
  );
  expect(new Set(names).size).toBe(cpus.length);
  for (const family of [
    /^AMD Ryzen \d/,
    /Threadripper/,
    /^AMD EPYC /,
    /^Intel Core /,
    /^Intel Xeon /,
  ]) {
    expect(
      cpus.some(({ name }) => family.test(String(name))),
      String(family),
    ).toBe(true);
  }
});

test("each AVX2 processor has numeric specifications and a source", () => {
  for (const cpu of cpus) {
    expect(["AMD", "Intel"]).toContain(cpu.brand);
    expect(cpu.name).toMatch(new RegExp(`^${cpu.brand} .+\\d`));
    expect(cpu.avx2).toBe(true);
    expect(cpu.source).toMatch(/^https:\/\/\S+$/);
    if ("avx512" in cpu) expect(typeof cpu.avx512).toBe("boolean");
    for (const key of [
      "cores",
      "threads",
      "watts",
      "memorySpeed",
      "channels",
      "pcie",
      "lanes",
      "sockets",
    ]) {
      if (["cores", "threads", "watts"].includes(key) || key in cpu) {
        expect(cpu[key], `${cpu.name} ${key}`).toBeGreaterThan(0);
        expect(Number.isInteger(cpu[key])).toBe(true);
      }
    }
    expect(cpu.threads).toBeGreaterThanOrEqual(cpu.cores as number);
    expect(cpu.threads).toBeLessThanOrEqual(2 * Number(cpu.cores));
  }
});

test("preserves base power and thread counts for SMT and hybrid desktop CPUs", () => {
  expect(cpus.find((cpu) => cpu.name === "AMD Ryzen 9 7950X")).toMatchObject({
    watts: 170,
    cores: 16,
    threads: 32,
    avx512: true,
  });
  expect(cpus.find((cpu) => cpu.name === "Intel Core i9-14900K")).toMatchObject(
    {
      watts: 125,
      cores: 24,
      threads: 32,
      avx512: false,
    },
  );
});
