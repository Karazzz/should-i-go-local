import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, expect, test, vi } from "vitest";
import { execFile } from "node:child_process";
import { runBench } from "../cli-bench/run.mjs";
import { parseBench } from "../src/bench/results";

vi.mock("node:child_process", () => ({ execFile: vi.fn() }));
const dir = mkdtempSync(join(tmpdir(), "bench test "));
const path = join(dir, "my & private.gguf");
writeFileSync(path, "GGUF");
afterAll(() => rmSync(dir, { recursive: true, force: true }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

test("invokes llama-bench directly, requests a 4K test, writes importable JSON", async () => {
  const result = [
    {
      model_filename: path,
      model_type: "qwen3 4B Q4_K - Medium",
      n_gen: 128,
      n_prompt: 0,
      n_depth: 4096,
      avg_ts: 12,
    },
  ];
  const output = vi.spyOn(process.stdout, "write").mockReturnValue(true);
  execFile.mockImplementationOnce((bin, args, opts, done) => {
    done(null, JSON.stringify(result), "diagnostics");
  });
  await runBench([
    "--model",
    path,
    "--cpu",
    "--threads",
    "8",
    "--repetitions",
    "2",
  ]);
  const [bin, args, options] = execFile.mock.calls[0];
  expect(bin).toBe("llama-bench");
  expect(options.shell).toBe(false);
  expect(options.timeout).toBeGreaterThan(0);
  const flags = Object.fromEntries(
    args.flatMap((a, i) => (i % 2 ? [] : [[a, args[i + 1]]])),
  );
  expect(flags).toMatchObject({
    "-m": path,
    "-o": "json",
    "-p": "512",
    "-n": "128",
    "-d": "4096",
    "-r": "2",
    "-ngl": "0",
    "-dev": "none",
    "-t": "8",
  });
  expect(JSON.parse(output.mock.calls[0][0])).toEqual(result);
  expect(parseBench(output.mock.calls[0][0])[0]).toMatchObject({
    kind: "tg",
    rate: 12,
    candidate: null,
  });
});

test("default GPU invocation rejects output that the browser cannot import", async () => {
  const output = vi.spyOn(process.stdout, "write").mockReturnValue(true);
  execFile.mockImplementationOnce((bin, args, opts, done) =>
    done(null, JSON.stringify([{ n_gen: -5, n_prompt: 0, avg_ts: 12 }])),
  );
  await expect(runBench([path])).rejects.toThrow(/JSON/);
  const args = execFile.mock.calls[0][1];
  expect(args[args.indexOf("-ngl") + 1]).toBe("999");
  expect(args[args.indexOf("-r") + 1]).toBe("3");
  expect(output).not.toHaveBeenCalled();
});

test("fails cleanly on a missing binary or malformed output", async () => {
  execFile.mockImplementationOnce((bin, args, opts, done) =>
    done(Object.assign(new Error(path), { code: "ENOENT" })),
  );
  await expect(runBench([path])).rejects.toThrow(/llama-bench.*PATH/);
  execFile.mockImplementationOnce((bin, args, opts, done) =>
    done(null, "not JSON"),
  );
  await expect(runBench([path])).rejects.toThrow(/JSON/);
});

test("rejects remote, missing and ambiguous paths and arbitrary passthrough flags before spawn", async () => {
  for (const args of [
    [],
    ["https://example.org/m.gguf"],
    ["\\\\server\\share\\x.gguf"],
    [join(dir, "missing.gguf")],
    [path, path],
    [path, "--rpc", "host"],
    [path, "--threads", "1;whoami"],
    [path, "--repetitions", "0"],
    [path, "--threads", "1,2"],
    [path, "--threads"],
    [path, "--model", path],
  ])
    await expect(runBench(args)).rejects.toThrow();
  expect(execFile).not.toHaveBeenCalled();
});
