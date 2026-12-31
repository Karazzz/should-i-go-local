# Import a public model and run it locally

Open **Import from Hugging Face**. Paste `Qwen/Qwen3-8B-GGUF` or the model page `https://huggingface.co/Qwen/Qwen3-8B-GGUF`. A link ending in `?model=Qwen/Qwen3-8B-GGUF` can prefill an unknown repo. Check the owner, then select **Confirm import**. Use the exact spelling; file links, branches, parameters, fragments and other hosts are rejected.

Confirmation requests public JSON from `huggingface.co`: model metadata, then `config.json`. If a GGUF repo has no config, the importer can check **one** public base repo named on its model card and read its config. Hugging Face sees your IP and the requested paths. Requests omit credentials and referrer, reject redirects, and have a 20-second total timeout and a 2 MB cap per response. No weights, remote Python, rig details or usage history are required. Only put public IDs in links; query strings can appear in hosting logs.

The importer supports dense causal text models with a standard attention layout and at least 4,096 tokens of context. It rejects gated models, adapters and unsupported configurations such as MoE or multimodal models. The catalog may have manually reviewed entries beyond these limits.

- **File size:** within the submitted repo, prefer Q4_K_M, then Q4_K_S, Q4_K, Q4_0 or Q4_1. A split file counts only if every numbered shard has a size. Sizes use decimal GB. To use a specific conversion, import its GGUF repo directly.
- **Estimated Q4:** if no qualifying file exists, use the reported parameter count × 0.625 bytes (approximately five bits per parameter including overhead). This does not establish the availability of a conversion. Runtime buffers and KV cache consume additional memory.

## Commands

**Run it now** follows **Use cases**. For compatible single-user desktop setups, install LM Studio, find a compatible GGUF in Discover and select it in Chat. Terminal commands appear below. Copying a command does not execute it. Review the source, license and support in your installed runtime before running. `-hf` and `ollama run` may download weights. Replace a template such as `./model-Q3.gguf` with a trusted local file of the matching quantization.

[llama.cpp options](https://github.com/ggml-org/llama.cpp/blob/master/tools/cli/README.md) use 4K tokens per user to match the estimator. Multiple users start `llama-server` on loopback with one slot per user. CPU threads use known physical cores. Verify the GPU order with `llama-cli --list-devices`; the split follows rig order, reserving 1 GB per device. Full GPU placement includes the output layer. Partial and expert offload assume roughly equal layer sizes. Adjust placement after checking actual memory use. Unknown hardware, insufficient capacity and diffusion models have no suggested command.

For the original Qwen3 dense series, the checked Q4_K_M sources are [4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF/tree/main), [8B](https://huggingface.co/Qwen/Qwen3-8B-GGUF/tree/main), [14B](https://huggingface.co/Qwen/Qwen3-14B-GGUF/tree/main) and [32B](https://huggingface.co/Qwen/Qwen3-32B-GGUF/tree/main). Single-user Q4 alternatives use verified Ollama tags: [0.6b](https://ollama.com/library/qwen3:0.6b), [1.7b](https://ollama.com/library/qwen3:1.7b), [4b](https://ollama.com/library/qwen3:4b), [8b](https://ollama.com/library/qwen3:8b), [14b](https://ollama.com/library/qwen3:14b), [32b](https://ollama.com/library/qwen3:32b). Ollama manages context and placement independently. Remote files and tags can change.

## 简体中文

点击模型列表下方的**从 Hugging Face 导入**，粘贴 `Qwen/Qwen3-8B-GGUF` 或对应的 `https://huggingface.co/` 模型主页。链接末尾加 `?model=Qwen/Qwen3-8B-GGUF` 可预填目录外的模型。请核对作者与仓库，再点**确认导入**。请使用原始大小写；不支持文件链接、分支、查询参数、片段或其他域名。

确认后才会向 `huggingface.co` 请求公开元数据和 `config.json`。GGUF 仓库缺少配置时，最多再查询模型卡中指定的一个公开基座仓库。对方可见 IP 与请求路径。请求不携带凭据或来源页，拒绝重定向；总超时 20 秒，每个响应最多 2 MB。不下载权重、不执行远程代码、不发送硬件或用量记录。链接查询参数可能进入托管日志，请仅使用公开 ID。

支持标准注意力结构、上下文不少于 4096 词元的稠密因果文本生成模型。受限仓库、适配器、混合专家、多模态等不支持自动导入。目录中可包含另行核验的模型。

优先取当前仓库 Q4_K_M 等常用 Q4 文件的实际大小，分片需齐全，按十进制 GB 统计。没有合适文件时按参数量 × 0.625 字节估算，并标注“Q4 估算”。估算无法保证有对应量化文件。运行时还需要缓存和额外内存。

**立即运行**位于**使用场景**下方。兼容的单人桌面配置可安装 LM Studio，在 Discover 下载兼容的 GGUF 文件后，在 Chat 中选择模型。终端命令直接显示在下方。复制命令不会执行或安装软件。先核验来源、许可证和运行环境；`-hf` 和 `ollama run` 可能下载权重。模板中的 `./model-Q3.gguf` 等路径需换成量化等级匹配的可信本地文件。llama.cpp 按每人 4K 词元配置，多人模式在本机回环地址启动服务；线程数取已知物理核心数。多卡按装机顺序分配，每个设备预留 1 GB。上文列出了已核对的 Qwen3 文件和 Ollama 标签；Ollama 自行管理上下文与设备。

## Node 24 / 自动化接口

```js
import { fetchModel, parseModel, parseRepo } from "./src/hub/import.ts";

const repo = parseRepo("https://huggingface.co/Qwen/Qwen3-8B-GGUF");
if (repo) {
  const candidate = await fetchModel(repo);
  console.log(candidate.repo, candidate.q4Source, candidate.weights);
}
// Offline / 离线: parseModel(repo, metadata, config)
```

`parseRepo(input)` returns `owner/name` or `null`. `fetchModel(input, request = fetch, signal?)` returns `Promise<HubModel>`. `parseModel(input, metadata, config)` accepts `/api/models/{repo}?blobs=true` JSON and the parsed Transformers config. Both return `Model` plus `q4Source: "gguf" | "estimate"`, `ggufFile?` and `configRepo`. Only `fetchModel` resolves linked configs. `HubError.code` is `invalid`, `unsupported` or `network`.

`repoCreated` records repository creation only. For draft PRs, verify the conversion and runtime, add `release` and `year` from public weight release evidence, then run `npm test`. / `repoCreated` 只表示仓库创建日。审核草稿 PR 时请核验量化文件和运行环境，依据权重公开日期补充 `release`、`year` 和出处，再运行 `npm test`。
