# Import a public model and run it locally

Open **Import from Hugging Face**. Paste `Qwen/Qwen3-8B-GGUF` or the model page `https://huggingface.co/Qwen/Qwen3-8B-GGUF`. A link ending in `?model=Qwen/Qwen3-8B-GGUF` can prefill an unknown repo. Check the owner, then select **Confirm import**. Use the exact spelling; file links, branches, parameters, fragments and other hosts are rejected.

Confirmation requests public JSON from `huggingface.co`: model metadata, then `config.json`. If a GGUF repo has no config, the importer can check **one** public base repo named on its model card and read its config. Hugging Face sees your IP and the requested paths. Requests omit credentials and referrer, reject redirects, and have a 20-second total timeout and a 2 MB cap per response. No weights, remote Python, rig details or usage history are required. Only put public IDs in links; query strings can appear in hosting logs.

The importer supports dense causal text models with a standard attention layout and at least 4,096 tokens of context. It rejects gated models, adapters and unsupported configurations such as MoE or multimodal models. The catalog may have manually reviewed entries beyond these limits.

- **File sizes:** the importer groups complete GGUF variants by bit depth. It prefers Q4_K_M for four-bit weights and counts each numbered shard once. See [quantization sources](model-sources.md) for the selection rules. Sizes use decimal GB. To use a specific conversion, import its GGUF repo directly.
- **Estimated Q4:** without a Q4 file, use the reported parameter count × 0.625 bytes (approximately five bits per parameter including overhead). If the total is missing, approximate the Q4 sorting value from the nearest measured bit depth: file size × 5 / (bits + 1). Available files retain their measured sizes for the charts and launch checks. A sorting estimate does not establish the availability of a conversion.

## Commands

**Run it now** requires a matching single GGUF file, a supported dense architecture and a viable hardware estimate. **Deployment guide** replaces commands for unknown files, unsupported architectures, insufficient memory, a No verdict, mixed GPU vendors, sharded files and downloads of 100 GB or more. The size threshold is a precaution for disk and transfer planning. Larger deployments can work with the appropriate runtime and hardware. Check the license, free space and installed backend. The browser does not verify your drivers or execute commands.

[llama.cpp options](https://github.com/ggml-org/llama.cpp/blob/master/tools/cli/README.md) use 4K tokens per user. `-hf` and `-hff` select the exact repository and filename and can download weights. Multiple users start `llama-server` on loopback with one slot per user. CPU threads use known physical cores. Verify GPU order with `llama-cli --list-devices`; the split follows rig order, reserving 1 GB per device. Full GPU placement includes the output layer. Partial offload assumes roughly equal layers. Inspect actual allocations before increasing context.

For the original Qwen3 dense series, the checked Q4_K_M sources are [4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF/tree/main), [8B](https://huggingface.co/Qwen/Qwen3-8B-GGUF/tree/main), [14B](https://huggingface.co/Qwen/Qwen3-14B-GGUF/tree/main) and [32B](https://huggingface.co/Qwen/Qwen3-32B-GGUF/tree/main). Single-user Q4 alternatives use verified Ollama tags: [0.6b](https://ollama.com/library/qwen3:0.6b), [1.7b](https://ollama.com/library/qwen3:1.7b), [4b](https://ollama.com/library/qwen3:4b), [8b](https://ollama.com/library/qwen3:8b), [14b](https://ollama.com/library/qwen3:14b), [32b](https://ollama.com/library/qwen3:32b). Ollama manages context and placement independently. Remote files and tags can change.

## 简体中文

点击模型列表下方的**从 Hugging Face 导入**，粘贴 `Qwen/Qwen3-8B-GGUF` 或对应的 `https://huggingface.co/` 模型主页。链接末尾加 `?model=Qwen/Qwen3-8B-GGUF` 可预填目录外的模型。请核对作者与仓库，再点**确认导入**。请使用原始大小写；不支持文件链接、分支、查询参数、片段或其他域名。

确认后才会向 `huggingface.co` 请求公开元数据和 `config.json`。GGUF 仓库缺少配置时，最多再查询模型卡中指定的一个公开基座仓库。对方可见 IP 与请求路径。请求不携带凭据或来源页，拒绝重定向；总超时 20 秒，每个响应最多 2 MB。不下载权重、不执行远程代码、不发送硬件或用量记录。链接查询参数可能进入托管日志，请仅使用公开 ID。

支持标准注意力结构、上下文不少于 4096 词元的稠密因果文本生成模型。受限仓库、适配器、混合专家、多模态等不支持自动导入。目录中可包含另行核验的模型。

优先取当前仓库 Q4_K_M 等常用 Q4 文件的实际大小，分片需齐全，按十进制 GB 统计。没有 Q4 时按参数量 × 0.625 字节估算；参数量也缺失时，用最接近的量化档位大小 × 5 /（位数 + 1）作为排序依据，标注“Q4 估算”。图表和启动检查仍使用已有文件的实际大小。运行时还需要缓存和额外内存。

**立即运行**要求有匹配的单文件 GGUF、受支持的稠密模型架构和可行的硬件配置。容量不足、判定为 No、非 CPU 部署混用不同厂商的显卡、分片文件、兼容性未确认或权重达到 100 GB 时，显示**部署指南**。100 GB 是提醒核对磁盘空间和下载量的保守阈值。运行前请检查来源、许可证、设备顺序和推理后端。复制命令不会执行或安装软件。`-hf` 和 `-hff` 指定仓库及文件，执行时可能下载权重。llama.cpp 按每人 4K 词元配置，多人模式在本机回环地址启动服务；Ollama 自行管理上下文与设备。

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

`parseRepo(input)` returns `owner/name` or `null`. `fetchModel(input, request = fetch, signal?)` returns `Promise<HubModel>`. `parseModel(input, metadata, config)` accepts `/api/models/{repo}?blobs=true` JSON and the parsed Transformers config. Both return `Model` plus `architecture`, `variants`, `q4Source: "gguf" | "estimate"`, `ggufFile?` and `configRepo`. Only `fetchModel` resolves linked configs. `HubError.code` is `invalid`, `unsupported` or `network`.

`repoCreated` records repository creation only. For draft PRs, verify the conversion and runtime, add `release` and `year` from public weight release evidence, then run `npm test`. / `repoCreated` 只表示仓库创建日。审核草稿 PR 时请核验量化文件和运行环境，依据权重公开日期补充 `release`、`year` 和出处，再运行 `npm test`。
