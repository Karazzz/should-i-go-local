# Local hardware detection / 本机硬件检测

From a checkout with Node 24 and dependencies installed, run `npm run build` once. The examples below use the resulting standalone JavaScript file. You can replace `node lib/cli.mjs` with the path to a native executable for your platform; it includes Node and the calculator.

在源码目录中使用 Node 24 并安装项目依赖后，先执行一次 `npm run build`。下列命令中的 `node lib/cli.mjs` 可换为对应系统的独立可执行文件路径。独立版已包含 Node 和计算器。

```sh
node lib/cli.mjs --help
node lib/cli.mjs
node lib/cli.mjs --no-open
node lib/cli.mjs --detect
node lib/cli.mjs --json
node lib/cli.mjs --recommend --json
node lib/cli.mjs bench ./model.gguf --threads 8 > private-bench.json
node lib/cli.mjs --mcp
```

**Browser.** No arguments opens a local page; `--no-open` prints its private URL for manual use. Stop the server with Ctrl+C. It listens on a random `127.0.0.1` port. The browser receives CPU, logical thread count, RAM and GPU facts in `#detect=`. The fragment stays out of HTTP requests and is removed after import on loopback. The original URL can remain in terminal or browser history. Keep it private. Review your configuration before sharing.

**Hardware.** `--detect` prints a summary. `--json` returns `cpu`, `threads`, `ram`, `gpus` (names and optional `vram`) and `matched` (catalog GPU names). Memory sizes are rounded to whole GiB. `--recommend` adds up to five estimates; unknown speeds can leave this list empty. No hardware data is uploaded. On loopback, the detection buttons request `/api/detect` from the local development or preview server, or reuse the CLI startup scan. Confirm one model per click. Public pages use WebGL, which may show only one GPU and cannot identify the CPU model.

- Windows: `nvidia-smi` plus PowerShell/CIM and 64-bit driver memory values when available. The 32-bit `AdapterRAM` field is unreliable for large GPUs.
- Linux: `nvidia-smi`, DRM sysfs memory values and `lspci` if available. macOS: `system_profiler`. No utility is installed automatically.
- Automatic GPU selection requires a matching product name and VRAM size. Mobile suffixes such as Max-Q and Laptop GPU are matched separately. The CLI skips ambiguous desktop/mobile pairs such as the 8 GB GeForce GTX 1070. Drivers can omit suffixes; verify the result.
- For an unlisted CPU, RAM counts toward capacity; CPU bandwidth and power remain unknown and its watts are excluded from totals. Apple unified memory counts once as system RAM. Catalog CPU memory settings are estimates; adjust channels and speed in the builder.

**Benchmarks.** `bench` expects an existing local GGUF and `llama-bench` on `PATH`. Optional flags: `--cpu`, `--threads 1..1024`, `--repetitions 1..20`. Raw JSON may contain filesystem paths. Keep it private.

**MCP.** Configure a trusted stdio client with `command: "node"` and `args: ["/absolute/path/to/lib/cli.mjs", "--mcp"]`. Tools: `detect_hardware`, `recommend_models` (both take `{}`), and `estimate_model` (`{"repo":"Qwen/Qwen3-4B"}`). These read local hardware on first use and use the built-in catalog. No benchmark or command execution tool is exposed. Your client receives tool results and may forward them to its model provider.

## 简体中文

**本地页面。** 不带参数时自动打开浏览器；`--no-open` 只打印本机专用网址。按 Ctrl+C 停止服务。服务仅在 `127.0.0.1` 随机端口监听。CPU、逻辑线程数、内存和显卡信息放在 `#detect=` 片段中，不随 HTTP 请求发送。本机页面导入后会移除片段，但原始网址可能留在终端或浏览器历史中。请勿公开该网址。分享配置前请先核对。

**检测。** `--detect` 输出摘要；`--json` 返回 `cpu`、`threads`、`ram`、`gpus`（名称和可选显存 `vram`）及 `matched`（匹配到的显卡型号）。内存和显存按 GiB 四舍五入。`--recommend` 最多提供五个估算结果；速度未知时可能没有推荐。检测不会上传硬件信息。在本机回环地址上点击检测按钮时，页面会访问开发或预览服务器的 `/api/detect`，或复用命令行启动时的扫描结果。每次可确认一个型号。公开网页通过 WebGL 检测，可能只看到一张显卡，无法确定 CPU 型号。

- Windows 使用 `nvidia-smi`、PowerShell/CIM 和驱动的 64 位显存值。Linux 使用 `nvidia-smi`、DRM sysfs 和可用的 `lspci`；macOS 使用 `system_profiler`。不会自动安装工具。
- 只有型号和显存均匹配的显卡才会自动加入。Max-Q 和 Laptop GPU 等移动版单独匹配。工具会跳过已知台式机版与移动版同名、显存相同的型号（如 8 GB 的 GeForce GTX 1070）。驱动可能省略后缀，请核对结果。
- 目录外的 CPU 只计内存，不估算 CPU 带宽，功耗合计也会缺少这部分。Apple 统一内存仅作为系统内存计算一次。目录内 CPU 的内存速度和通道数为预设值，可手动修改。

**跑分。** `bench` 需要本地 GGUF 文件以及 `PATH` 中已安装的 `llama-bench`。可选 `--cpu`、`--threads 1..1024`、`--repetitions 1..20`。原始 JSON 可能包含本机路径，请勿公开。

**MCP。** 在可信客户端中设置 stdio 命令 `node`，参数为 `["/绝对路径/lib/cli.mjs", "--mcp"]`。`detect_hardware` 和 `recommend_models` 传入 `{}`，`estimate_model` 传入 `{"repo":"Qwen/Qwen3-4B"}`。首次使用工具时检测硬件，并使用内置目录。没有执行命令或跑分的工具。客户端可读取结果，并可能转发给模型服务商。

## Library and packaging / 库与打包

```js
import { hardware, models, estimate, recommend } from "./lib/index.mjs";
const parts = hardware.filter((p) => p.name === "RTX 4090");
console.log(
  estimate(
    parts,
    models.find((m) => m.repo === "Qwen/Qwen3-4B"),
  ),
);
console.log(recommend(parts, models).slice(0, 3));
```

Run `npm run tools` after Vite to regenerate both modules and types. `node tests/detect-smoke.mjs --browser` checks the built CLI with Playwright. `node cli/sea.mjs` produces a native executable and SHA-256 checksum under `cli/out/`. Windows supports Node 24 with PowerShell; for Linux and macOS use Node 26's built-in `--build-sea`. The manual GitHub Actions workflow builds all three platforms and stores artifacts. A matching tag and explicit `draft_tag` input also create a draft release. Restore executable permissions with `chmod +x` if lost on extraction. Artifacts lack publisher signatures; verify their provenance and checksum before use.

在 Vite 构建后执行 `npm run tools` 生成两个模块和类型声明。`node tests/detect-smoke.mjs --browser` 使用 Playwright 验证打包结果。执行 `node cli/sea.mjs` 在 `cli/out/` 生成本机可执行文件和 SHA-256 校验值。Windows 支持 Node 24 和 PowerShell；Linux、macOS 使用 Node 26 内置的 `--build-sea`。手动触发的 GitHub Actions 工作流默认保存三个平台的构建产物；选中已有标签并明确填写同名 `draft_tag` 可创建发布草稿。解压后如丢失执行权限，请使用 `chmod +x` 恢复。产物未经过发布者签名，请先核验来源和校验值。
