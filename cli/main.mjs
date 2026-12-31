import { gunzipSync } from "node:zlib";
import { runBench } from "../cli-bench/run.mjs";
import { models, recommend, detectRig } from "./index.mjs";
import { serveMcp } from "./mcp.mjs";
import { probe } from "./probe.mjs";
import { listen, openBrowser } from "./server.mjs";

const help = `should-i-go-local [options]
  (no options)    Detect hardware and open a local browser / 检测硬件并打开本地页面
  --no-open       Print the private loopback URL only / 只打印本机专用网址
  --detect        Print hardware and exit / 输出硬件信息并退出
  --json          Print machine-readable JSON / 输出 JSON
  --recommend     Estimate up to five model options / 估算并推荐至多五个模型
  bench FILE.gguf [--cpu] [--threads N] [--repetitions N]
                  Run installed llama-bench locally / 使用已安装的 llama-bench 本地测试
  --mcp           MCP tools over stdio / 通过标准输入输出提供 MCP 工具
  --help, -h      Show help / 帮助

No uploads. Keep the URL and raw benchmark output private. Ctrl+C stops the server.
不上传数据。请勿公开本机网址或原始跑分。按 Ctrl+C 停止服务。`;

async function main(args) {
  if (args.includes("--help") || args.includes("-h")) return console.log(help);
  if (args[0] === "bench") return runBench(args.slice(1));
  if (args.length === 1 && args[0] === "--mcp") {
    let facts;
    return serveMcp(() => (facts ??= probe()));
  }
  if (!args.length || (args.length === 1 && args[0] === "--no-open")) {
    const facts = probe();
    const payload = encodeURIComponent(JSON.stringify(facts));
    const site = JSON.parse(
      gunzipSync(Buffer.from(__SITE__, "base64")).toString("utf8"),
    );
    const { url } = await listen(site, () => facts);
    const target = url + "#detect=" + payload;
    console.log(target);
    console.error(
      "Private local URL · Ctrl+C to stop / 本机专用网址 · 按 Ctrl+C 停止",
    );
    if (!args.length) openBrowser(target);
    return;
  }
  if (!args.every((s) => ["--detect", "--json", "--recommend"].includes(s)))
    throw new Error(
      "Invalid arguments; see --help. / 参数无效，请查看 --help。",
    );
  const facts = probe();
  const parts = detectRig(facts).filter(Boolean);
  const matched = parts.filter((p) => p.type === "GPU").map((p) => p.name);
  const recommendations = args.includes("--recommend")
    ? recommend(parts, models).slice(0, 5)
    : undefined;
  if (args.includes("--json"))
    return console.log(JSON.stringify({ ...facts, matched, recommendations }));
  console.log(`CPU: ${facts.cpu ?? "?"} · RAM: ${facts.ram ?? "?"} GB`);
  for (const g of facts.gpus)
    console.log(`GPU: ${g.name} · ${g.vram ?? "?"} GB`);
  console.log(`Matched GPUs / 匹配显卡: ${matched.join(", ") || "—"}`);
  if (recommendations) {
    console.log("Estimates / 估算:");
    if (!recommendations.length) console.log("No verified fit / 暂无可靠推荐");
    for (const x of recommendations)
      console.log(
        `${x.model.repo} · ${x.deployment} · Q${x.quant} · ${x.context} tokens · ${x.speed?.join("–") ?? "?"} tok/s`,
      );
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
