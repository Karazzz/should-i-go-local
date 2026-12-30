import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { bundle } from "./bundle.mjs";

const windows = process.platform === "win32";
const [major, minor] = process.versions.node.split(".").map(Number);
const builtin = major > 25 || (major === 25 && minor >= 5);
if (!builtin && !windows)
  throw new Error(
    "Use Node 26 for native Linux/macOS packaging. / Linux 和 macOS 打包请使用 Node 26。",
  );
const name = `should-i-go-local-${process.platform}-${process.arch}${windows ? ".exe" : ""}`;
const output = resolve("cli/out", name);
mkdirSync("cli/out", { recursive: true });
const tmp = mkdtempSync(resolve("cli/out/sea-"));
const config = join(tmp, "config.json");
const main = join(tmp, "main.cjs");
const blob = join(tmp, "sea.blob");

try {
  writeFileSync(main, await bundle("lib/cli.mjs", "cjs"));
  writeFileSync(
    config,
    JSON.stringify({
      main,
      output: builtin ? output : blob,
      disableExperimentalSEAWarning: true,
      execArgvExtension: "none",
    }),
  );
  if (builtin) {
    execFileSync(process.execPath, ["--build-sea", config], {
      stdio: "inherit",
    });
    if (process.platform === "darwin")
      execFileSync("codesign", ["--force", "--sign", "-", output]);
  } else {
    // Node 24 Windows: follow the documented SEA resource and fuse procedure
    // on a disposable copy of Node. Do not require an npm injector.
    execFileSync(process.execPath, ["--experimental-sea-config", config], {
      stdio: "inherit",
    });
    const copy = join(tmp, "node.exe");
    copyFileSync(process.execPath, copy);
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        readFileSync("cli/resource.ps1", "utf8"),
      ],
      {
        env: { ...process.env, SEA_EXE: copy, SEA_BLOB: blob },
        stdio: "inherit",
      },
    );
    const exe = readFileSync(copy);
    const fuse = "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2:0";
    const index = exe.indexOf(fuse);
    if (index < 0 || index !== exe.lastIndexOf(fuse))
      throw new Error("Missing or ambiguous Node SEA fuse");
    exe[index + fuse.length - 1] = "1".charCodeAt(0);
    writeFileSync(output, exe);
  }
  const help = execFileSync(output, ["--help"], {
    encoding: "utf8",
    timeout: 10000,
  });
  if (!help.includes("--recommend")) throw new Error("SEA startup failed");
  const digest = createHash("sha256")
    .update(readFileSync(output))
    .digest("hex");
  writeFileSync(`${output}.sha256`, `${digest}  ${name}\n`);
  console.log(output);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
