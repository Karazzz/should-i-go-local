# Model sources / 模型数据来源

Snapshot: 2026-12-30 (China time). [Catalog](../src/data/models.json): 109 checkpoints from 15 publisher accounts, including 60 released in 2026. See [release evidence and inputs for entries 71–109](model-releases.md). `release` records public weight availability to the precision supported by the evidence. Some publishers require license acceptance. Estimates cover text inference.

## Quantization inventory · 2027-01-01

The [offline inventory](../src/data/quantizations.json) covers all 109 checkpoints. It supersedes the historical Q4 baselines below for the calculator. Run `node scripts/quantizations.mjs` with Node 24 to reproduce the inventory from [290 pinned conversion trees](../scripts/quantization-sources.json). Only public metadata is requested. Sources were selected from the existing evidence and Hugging Face `base_model:quantized` GGUF listings, preferring publisher and established conversion repositories matching the original checkpoint. Other conversions may exist.

Each of the 688 bars across the catalog represents one complete GGUF set at a nominal bit depth. `gb` sums all file bytes divided by 10⁹. Exclude auxiliary projectors, draft heads and incomplete splits. A `.partNofM` byte split requires assembly; it cannot be launched directly. Prefer Q2_K, Q3_K_M, Q4_K_M, Q5_K_M, Q6_K and Q8_0 where present; ties follow the source order. The chart lists other formats separately. Mixed formats such as MXFP4_MOE and F8M4 are grouped with 4-bit weights. Different tensors can use different precisions, so size may decrease at a higher nominal level. Files and sizes alone cannot confirm runtime support.

The [DeepSeek 1214 config](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/blob/main/config.json) and both Tencent Hy4 Flash configurations specify Engram. Qwen4 35B and Qwen3.8 Flash Next specify n-gram embeddings. Total file sizes include the bundled lookup tables. Moving tables between RAM and VRAM requires runtime support. Follow the exact conversion's instructions; [Unsloth's DeepSeek table guide](https://huggingface.co/unsloth/DeepSeek-V4.1-Flash-1214-GGUF/blob/main/engram/README.md) applies to its own files.

量化清单来自 290 个固定版本的公开仓库，覆盖全部 109 个模型。每档用一组完整文件的实际字节数计算权重大小，其他格式单独列出。档位表示标称精度，混合量化可能出现较高档位文件更小的情况。完整权重已包含查找表；卸载 Engram 和卸载专家是不同的操作。

## Reproduce the inputs for entries 1–70

For each `repo`, read `https://huggingface.co/{repo}` and `https://huggingface.co/{repo}/raw/main/config.json`. Use `text_config` when present. The 61 additions were checked against those official configs. The original nine entries keep their previous Q4 estimates and KV geometry; the public cards for [Llama 3.1](https://huggingface.co/meta-llama/Llama-3.1-8B-Instruct), [3.3](https://huggingface.co/meta-llama/Llama-3.3-70B-Instruct) and [Gemma 3](https://huggingface.co/google/gemma-3-12b-it) supply context because their raw configs are gated.

`weights` is decimal GB. For additions, use the file sizes in `https://huggingface.co/api/models/unsloth/{checkpoint}-GGUF?blobs=true` where `checkpoint` is the part after `/` in `repo` (use `gemma-4-12b-it` for the 12B GGUF). These community conversions supply **file sizes only**. Select `{checkpoint}-Q4_K_M.gguf` or all numbered shards of that variant, sum bytes and round **up** to 0.01 GB. For example, [Qwen3.5-9B](https://huggingface.co/unsloth/Qwen3.5-9B-GGUF) is 5,680,522,464 bytes → 5.69 GB. Use `-UD-Q4_K_M` instead for [Qwen3.6-35B-A3B](https://huggingface.co/unsloth/Qwen3.6-35B-A3B-GGUF), [Qwen3.8-27B](https://huggingface.co/unsloth/Qwen3.8-27B-GGUF), [Gemma 4 26B](https://huggingface.co/unsloth/gemma-4-26B-A4B-it-GGUF) and [Mistral Small 4](https://huggingface.co/unsloth/Mistral-Small-4-119B-2603-GGUF). Count only one quantization. Exclude separate vision/audio projectors, draft models and runtime allocations. Files on `main` can change.

### Additional Chinese checkpoints (entries 46–70)

For these 25 models from nine publishers, use the same size calculation with these exceptions:

- Unsloth `UD-Q4_K_M` for MiniMax-M2.7, MiniMax-M3, MiMo-V2.5, MiMo-V2.5-Pro, GLM-5.1 and GLM-5.2.
- `bartowski/{checkpoint}-GGUF` for both Yi-Coder models and MiMo-V2.6-Distill-Qwen-9B; prefix the four Hunyuan checkpoint names with `tencent_` as in [Hunyuan 4B](https://huggingface.co/bartowski/tencent_Hunyuan-4B-Instruct-GGUF).
- [Kimi K2.7 Code](https://huggingface.co/mradermacher/Kimi-K2.7-Code-GGUF): sum the 13 `Q4_K_M.gguf.part*` files. For [InternLM3](https://huggingface.co/internlm/internlm3-8b-instruct-gguf) and [InternLM2.5](https://huggingface.co/internlm/internlm2_5-7b-chat-gguf), use the publisher's `q4_k_m.gguf`.

Model-specific assumptions:

- [MiniMax M2](https://huggingface.co/MiniMaxAI/MiniMax-M2) supplies the approximate 10/230 active ratio for M2.5 and M2.7. [M3](https://huggingface.co/MiniMaxAI/MiniMax-M3) uses 23/428; count all 60 KV layers and exclude auxiliary sparse routing buffers. [Kimi K2.5](https://huggingface.co/moonshotai/Kimi-K2.5) and [K2.7 Code](https://huggingface.co/moonshotai/Kimi-K2.7-Code) use 32/1000 and compressed MLA (512 + 64).
- [MiMo V2.5](https://huggingface.co/XiaomiMiMo/MiMo-V2.5/raw/main/config.json) has 9 global layers with 4 KV heads and 39 sliding layers with 8 heads. [Pro](https://huggingface.co/XiaomiMiMo/MiMo-V2.5-Pro/raw/main/config.json) uses 8 heads throughout. Budget `2 × (192 + 128)` bytes per head for asymmetric K and V, charging sliding layers at full length. This can substantially overstate long-context memory with 128-token rolling caches. The 9B distillation follows Qwen3.5.
- Use [GLM-5](https://huggingface.co/zai-org/GLM-5)'s 40/744 ratio as an approximation through 5.2 and [DeepSeek-V3](https://huggingface.co/deepseek-ai/DeepSeek-V3)'s 37/671 and 128K for V3.2. For both families allow one additional 128-element FP16 index key per layer alongside compressed MLA. [GLM-5.2](https://huggingface.co/zai-org/GLM-5.2) can share indices, reducing this allowance.
- [Hunyuan 7B](https://huggingface.co/tencent/Hunyuan-7B-Instruct/raw/main/config.json) uses its 32,768 configured limit despite the family card's 256K description. [InternLM2.5](https://huggingface.co/internlm/internlm2_5-7b-chat/raw/main/config.json) also uses 32,768 before runtime scaling. [ERNIE 4.5 21B](https://huggingface.co/baidu/ERNIE-4.5-21B-A3B-PT) and its Thinking variant use 3/21.

## Context and active parameters

- `context` counts input and output tokens together. Start from `max_position_embeddings`, using the publisher's native length where different. [Qwen3](https://huggingface.co/Qwen/Qwen3-4B) specifies 32,768 despite 40,960 positions; [Qwen2.5 Coder](https://huggingface.co/Qwen/Qwen2.5-Coder-32B-Instruct) needs YaRN beyond 32,768. [Qwen3.5–3.8](https://github.com/QwenLM/Qwen3.8) use 262,144 before extension. The [R1 family](https://huggingface.co/deepseek-ai/DeepSeek-R1) advertises 128K, and [Mistral Small 4](https://huggingface.co/mistralai/Mistral-Small-4-119B-2603) advertises 256K; use these below their configuration ceilings.
- `active` is the approximate MoE ratio of active to total parameters from each model card. Keep all expert weights in the memory budget. For example [gpt-oss](https://huggingface.co/openai/gpt-oss-20b) uses 3.6/21 or 5.1/117; [Gemma 4](https://huggingface.co/google/gemma-4-26B-A4B-it) uses 3.8/25.2; Mistral uses the model card's 6.5/119 (the [announcement](https://mistral.ai/news/mistral-small-4/) uses different counting conventions). This ratio alone cannot predict throughput.

## FP16 KV cache

Use `kvBytes` when present, otherwise `4 × layers × kvHeads × (headDim or 128)` bytes per token (K and V at two bytes each). `layers` counts independent KV producers. `hybrid` flags mixed attention patterns among additions. The linear estimate conservatively charges sliding layers for the full sequence; runtimes with rolling windows can use much less memory, especially at long contexts.

- [Qwen3.6](https://huggingface.co/Qwen/Qwen3.6-35B-A3B/raw/main/config.json) and related hybrids: count `full_attention` entries in `layer_types`, or divide by `full_attention_interval` for [Next](https://huggingface.co/Qwen/Qwen3-Coder-Next/raw/main/config.json). DeltaNet's fixed state and convolution buffers are outside the per-token estimate.
- [Gemma 4](https://huggingface.co/google/gemma-4-E2B-it/raw/main/config.json): remove trailing `num_kv_shared_layers`. Count local and global layers separately; `kvHeads` and `headDim` describe local layers. Sum `4 × heads × dimension` per independent layer. Global dimension is 512, local 256. For E2B, E4B, 12B, 26B and 31B respectively, local/global counts are 12/3, 20/4, 40/8, 25/5 and 50/10; global heads are 1, 2, 1, 2 and 4. Count both K and V buffers even for tied projections. E2B and E4B names refer to effective sizes; file sizes include embeddings.
- Compressed MLA: `kvBytes = layers × (kv_lora_rank + qk_rope_head_dim) × 2`. [R1-0528](https://huggingface.co/deepseek-ai/DeepSeek-R1-0528/raw/main/config.json) and [GLM-4.7-Flash](https://huggingface.co/zai-org/GLM-4.7-Flash/raw/main/config.json) use 512 + 64; [Small 4](https://huggingface.co/mistralai/Mistral-Small-4-119B-2603/raw/main/config.json) uses 256 + 64. `kvHeads` retains the config value. A backend expanding the latent into separate heads may need substantially more memory.

以上为单序列文本推理估算。权重按十进制 GB 计算，MoE 需要容纳所有专家。上下文不含额外扩展；滑窗按全长保守估算，MLA 假定后端支持压缩缓存。多模态投影、固定状态和运行时缓冲需另外预留。
