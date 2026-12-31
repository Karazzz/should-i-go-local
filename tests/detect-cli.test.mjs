import { expect, test } from "vitest";
import { get } from "node:http";
import {
  macCards,
  nvidiaCards,
  linuxCard,
  windowsCards,
} from "../cli/probe.mjs";
import { listen } from "../cli/server.mjs";
import { respond } from "../cli/mcp.mjs";

test("NVIDIA MiB rounding preserves duplicates and missing VRAM stays unknown", () => {
  expect(
    nvidiaCards("RTX 4090, 24564\r\nRTX 4090, 24564\nRTX 3090, [N/A]\n"),
  ).toEqual([
    { name: "RTX 4090", vram: 24 },
    { name: "RTX 4090", vram: 24 },
    { name: "RTX 3090" },
  ]);
});

test("Windows ignores truncated AdapterRAM and reads only 64-bit dedicated memory", () => {
  expect(
    windowsCards(
      JSON.stringify([
        { Name: "Intel Graphics", AdapterRAM: 4293918720 },
        { Name: "Sharing Monitor" },
        { Name: "AMD Radeon RX 7900 XTX", Bytes: 25769803776 },
      ]),
    ),
  ).toEqual([
    { name: "Intel Graphics" },
    { name: "AMD Radeon RX 7900 XTX", vram: 24 },
  ]);
  expect(windowsCards("")).toEqual([]);
});

test("Linux pairs PCI names with their own DRM memory values", () => {
  expect(
    linuxCard(
      "03:00.0 VGA compatible controller: AMD/ATI Navi 31 [Radeon RX 7900 XTX] (rev c8)",
      "25769803776\n",
    ),
  ).toEqual({ name: "Radeon RX 7900 XTX", vram: 24 });
  expect(
    linuxCard(
      "03:00.0 VGA compatible controller: AMD/ATI Navi 31 [Radeon RX 7900 XTX]",
      "",
    ),
  ).toEqual({ name: "Radeon RX 7900 XTX" });
});

test("macOS excludes shared memory and keeps discrete VRAM", () => {
  expect(
    macCards(
      JSON.stringify({
        SPDisplaysDataType: [
          { sppci_model: "Apple M4", spdisplays_vram_shared: "16 GB" },
          { sppci_model: "Radeon Pro W6600", spdisplays_vram: "8192 MB" },
        ],
      }),
    ),
  ).toEqual([{ name: "Apple M4" }, { name: "Radeon Pro W6600", vram: 8 }]);
  expect(macCards("invalid")).toEqual([]);
});

test("only same-origin local UI requests can read a hardware scan", async () => {
  const { server, url } = await listen({ "/": "ok" }, () => ({
    cpu: "Test CPU",
    gpus: [],
  }));
  const headers = { "X-Local-Scan": "1" };
  try {
    for (const origin of [
      "https://example.org",
      "http://localhost:4567",
      "null",
    ]) {
      expect(
        (await fetch(url + "api/detect", { headers: { ...headers, origin } }))
          .status,
      ).toBe(403);
    }
    const response = await fetch(url + "api/detect", {
      headers: { ...headers, origin: new URL(url).origin },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ cpu: "Test CPU", gpus: [] });
  } finally {
    server.close();
  }
});

test("loopback serves only bundled paths, including a Pages base, and rejects foreign hosts", async () => {
  const { server, url } = await listen({
    "/": "ok",
    "/project/assets/index.js": "module",
  });
  try {
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    expect(await (await fetch(url)).text()).toBe("ok");
    const asset = await fetch(url + "project/assets/index.js");
    expect(asset.headers.get("content-type")).toMatch(/javascript/);
    expect(await asset.text()).toBe("module");
    for (const path of [
      "%2e%2e%2fpackage.json",
      "constructor",
      "api/detect",
      "hardware/a.jpg",
    ]) {
      expect((await fetch(url + path)).status).toBe(404);
    }
    expect((await fetch(url, { method: "POST" })).status).toBe(405);
    expect(
      (await fetch(url, { headers: { origin: "https://foreign.example" } }))
        .status,
    ).toBe(403);
    const status = await new Promise((resolve, reject) =>
      get(url, { headers: { host: "foreign.example" } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      }).on("error", reject),
    );
    expect(status).toBe(403);
  } finally {
    server.close();
  }
});

test("MCP handles initialization and read-only local tools; no bench or shell tools", () => {
  const facts = { cpu: "Apple M4", ram: 16, gpus: [] };
  const call = (method, params) =>
    respond({ jsonrpc: "2.0", id: 1, method, params }, () => facts);
  expect(
    call("initialize", { protocolVersion: "2025-06-18" }).result
      .protocolVersion,
  ).toBe("2025-06-18");
  expect(
    respond({ jsonrpc: "2.0", method: "notifications/initialized" }),
  ).toBeUndefined();
  expect(call("tools/list").result.tools.map((t) => t.name)).toEqual([
    "detect_hardware",
    "recommend_models",
    "estimate_model",
  ]);
  expect(
    JSON.parse(
      call("tools/call", { name: "detect_hardware" }).result.content[0].text,
    ),
  ).toEqual(facts);
  expect(
    JSON.parse(
      call("tools/call", { name: "recommend_models" }).result.content[0].text,
    ),
  ).toEqual([]);
  const result = call("tools/call", {
    name: "estimate_model",
    arguments: { repo: "Qwen/Qwen3-4B" },
  }).result;
  expect(JSON.parse(result.content[0].text)).toMatchObject({
    fit: "cpu",
    speed: null,
  });
  expect(call("tools/call", { name: "bench" }).error.code).toBe(-32602);
  expect(
    call("tools/call", {
      name: "estimate_model",
      arguments: { repo: "secret" },
    }).error.code,
  ).toBe(-32602);
  expect(call("other").error.code).toBe(-32601);
});
