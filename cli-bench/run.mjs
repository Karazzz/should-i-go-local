import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";

const usage =
  "Usage / 用法: bench [--model] FILE.gguf [--cpu] [--threads 1..1024] [--repetitions 1..20]";

function count(value, max) {
  if (!/^[1-9]\d*$/.test(value) || Number(value) > max) throw new Error(usage);
  return value;
}

/** Run an installed llama-bench. Raw stdout is local/private; no upload.
 * @param {string[]} args Arguments after the bench subcommand.
 * @returns {Promise<void>}
 */
export async function runBench(args) {
  let file, threads, repetitions;
  let cpu = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--cpu" && !cpu) cpu = true;
    else if ((arg === "--threads" || arg === "-t") && !threads)
      threads = count(args[++i], 1024);
    else if ((arg === "--repetitions" || arg === "-r") && !repetitions)
      repetitions = count(args[++i], 20);
    else if ((arg === "--model" || arg === "-m") && !file) file = args[++i];
    else if (!arg.startsWith("-") && !file) file = arg;
    else throw new Error(usage);
  }
  // llama-bench splits comma-delimited model lists itself. Reject those
  // along with URLs, network shares, option-like paths and control bytes.
  if (
    !file ||
    !/\.gguf$/i.test(file) ||
    /^(-|[\\/]{2}|[a-z]+:\/\/)/i.test(file) ||
    /[,\x00-\x1f]/.test(file)
  )
    throw new Error(usage);
  const path = resolve(file);
  if (path.includes(",") || !(await stat(path).catch(() => null))?.isFile())
    throw new Error(
      "Expected a local GGUF file. 请指定本地 GGUF 文件。 " + usage,
    );

  const flags = [
    "-m",
    path,
    "-o",
    "json",
    "-p",
    "512",
    "-n",
    "128",
    "-d",
    "4096",
    "-r",
    repetitions ?? "3",
    "-ngl",
    cpu ? "0" : "999",
  ];
  if (cpu) flags.push("-dev", "none");
  if (threads) flags.push("-t", threads);
  const output = await new Promise((accept, reject) => {
    execFile(
      "llama-bench",
      flags,
      {
        shell: false,
        windowsHide: true,
        timeout: 30 * 60_000,
        maxBuffer: 1_000_000,
      },
      (err, stdout) => {
        if (!err) accept(stdout);
        else
          reject(
            new Error(
              err.code === "ENOENT"
                ? "llama-bench is required on PATH. 请将 llama-bench 加入 PATH。"
                : "llama-bench failed. Check the model, memory and -d support. 请检查模型、内存和 -d 支持。",
            ),
          );
      },
    );
  });
  let rows;
  try {
    rows = JSON.parse(output);
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 256 ||
      rows.some(
        (r) =>
          typeof r?.model_filename !== "string" ||
          typeof r.model_type !== "string" ||
          !Number.isFinite(r?.avg_ts) ||
          r.avg_ts <= 0 ||
          r.n_depth !== 4096 ||
          !(
            (r.n_prompt === 512 && r.n_gen === 0) ||
            (r.n_prompt === 0 && r.n_gen === 128)
          ),
      )
    )
      throw new Error();
  } catch {
    throw new Error("Invalid llama-bench JSON. llama-bench 输出无效。");
  }
  process.stdout.write(JSON.stringify(rows) + "\n");
}
