// Run after building. Optionally pass a SEA path instead of the Node CLI.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { estimate, hardware, models, recommend } from "../lib/index.mjs";

const gpu = hardware.find((p) => p.name === "RTX 4090");
const model = models.find((m) => m.repo === "Qwen/Qwen3-4B");
assert.equal(estimate([gpu], model).fit, "single");
assert.equal(recommend([], models).length, 0);
assert.ok(recommend([gpu], models).length > 0);
assert.ok(
  readFileSync("lib/cli.mjs", "utf8").startsWith("#!/usr/bin/env node\n"),
);
const exe = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
const command = exe ? resolve(exe) : process.execPath;
const args = exe ? [] : ["lib/cli.mjs"];
const run = (params, input) =>
  execFileSync(command, [...args, ...params], {
    input,
    encoding: "utf8",
    timeout: 25000,
  });
assert.match(run(["--help"]), /--recommend/);
const facts = JSON.parse(run(["--detect", "--recommend", "--json"]));
assert.ok(facts.ram > 0 && Array.isArray(facts.gpus));
assert.ok(facts.recommendations.every((e) => e.fit !== "insufficient"));
const responses = run(
  ["--mcp"],
  [
    "{",
    JSON.stringify({
      jsonrpc: "2.0",
      id: 4,
      method: "initialize",
      params: { protocolVersion: "2025-06-18" },
    }),
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    JSON.stringify({ jsonrpc: "2.0", id: 5, method: "tools/list" }),
  ].join("\n") + "\n",
)
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
assert.deepEqual(
  responses.map((r) => r.id),
  [null, 4, 5],
);
assert.equal(responses[0].error.code, -32700);
assert.equal(responses[2].result.tools.length, 3);

const child = spawn(command, [...args, "--no-open"], {
  stdio: ["ignore", "pipe", "inherit"],
});
const lines = createInterface({ input: child.stdout });
try {
  const [url] = await once(lines, "line", {
    signal: AbortSignal.timeout(20000),
  });
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/#detect=/);
  const html = await (await fetch(url)).text();
  const script = new URL(html.match(/<script[^>]+src="([^"]+)"/)[1], url);
  assert.equal(script.host, new URL(url).host);
  const js = await fetch(script);
  assert.ok(js.ok && js.headers.get("content-type").includes("javascript"));
  assert.equal((await fetch(new URL("/package.json", url))).status, 404);
  if (process.argv.includes("--browser")) {
    const { chromium } = await import("@playwright/test");
    const browser = await chromium.launch({
      channel: process.platform === "win32" ? "msedge" : undefined,
    });
    try {
      const page = await browser.newPage();
      const requests = [];
      page.on("request", (r) => requests.push(new URL(r.url()).pathname));
      await page.goto(url);
      await page.getByText(/Local scan/).waitFor({ timeout: 5000 });
      assert.equal(await page.locator('a[href="./reports/"]').count(), 1);
      await page.goto(new URL("/reports/", url).href);
      await page
        .getByRole("searchbox", { name: "Search models" })
        .waitFor({ timeout: 5000 });
      assert(!requests.some((p) => p.startsWith("/hardware/")));
      assert.equal(new URL(page.url()).hash, "");
      const fresh = await browser.newPage();
      await fresh.route("**/api/detect", (route) =>
        route.fulfill({ status: 404 }),
      );
      await fresh.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          return type === "webgl"
            ? {
                getExtension: (id) =>
                  id === "WEBGL_debug_renderer_info"
                    ? { UNMASKED_RENDERER_WEBGL: 1 }
                    : null,
                getParameter: () => "NVIDIA GeForce RTX 4090",
              }
            : get.call(this, type, ...rest);
        };
      });
      await fresh.goto(new URL("/", url).href);
      const installed = fresh.locator(".chip.installed");
      await fresh
        .getByRole("button", { name: "Detect GPU", exact: true })
        .click();
      assert.equal(await installed.count(), 0);
      await fresh
        .getByRole("button", { name: "RTX 4090", exact: true })
        .click({ timeout: 2000 });
      await installed.first().waitFor();
      assert.equal(await installed.count(), 1);
    } finally {
      await browser.close();
    }
  }
} finally {
  lines.close();
  child.kill();
}
console.log("CLI, library, MCP and loopback smoke passed.");
