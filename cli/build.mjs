import {
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  chmodSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
import { bundle } from "./bundle.mjs";

// Include only the built entry point and Vite's scripts/styles. Neither local
// photos nor generated report files belong in the CLI or the executable.
const html = readFileSync("dist/index.html", "utf8");
const src = html.match(/<script\b[^>]*\bsrc="([^"]+\.js)"/)?.[1];
const path = new URL(src, "http://localhost/").pathname;
if (!path.includes("/assets/")) throw new Error("Build the Vite site first.");
const site = { "/": html.replace("<html ", "<html data-bundled ") };
site["/reports/"] = site["/"].replaceAll("./assets/", "../assets/");
const dir = path.slice(0, path.lastIndexOf("/") + 1);
for (const file of readdirSync("dist/assets", { withFileTypes: true })) {
  if (file.isFile() && /\.(?:js|css)$/.test(file.name))
    site[dir + file.name] = readFileSync(`dist/assets/${file.name}`, "utf8");
}
if (!site[path]) throw new Error("Vite entry script missing");
const packed = gzipSync(JSON.stringify(site), { level: 9 }).toString("base64");
const [library, cli] = await Promise.all([
  bundle("cli/index.mjs", "es"),
  bundle("cli/main.mjs", "es", { __SITE__: JSON.stringify(packed) }),
]);
mkdirSync("lib", { recursive: true });
writeFileSync("lib/index.mjs", library);
writeFileSync("lib/cli.mjs", `#!/usr/bin/env node\n${cli}`);
chmodSync("lib/cli.mjs", 0o755);
