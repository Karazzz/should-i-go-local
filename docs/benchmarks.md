# Local benchmarks / 本机实测

## English

Use a trusted local GGUF and a recent [llama-bench](https://github.com/ggml-org/llama.cpp/tree/master/tools/llama-bench) on `PATH` with `-d` support. The CLI does not install software or fetch weights. Run **one** of these commands in a private folder (redirection overwrites the output file):

```sh
should-i-go-local bench "/models/Qwen3-4B-Q4_K_M.gguf" > bench.json
node cli-bench/index.mjs "/models/Qwen3-4B-Q4_K_M.gguf" > bench.json
llama-bench -m "/models/Qwen3-4B-Q4_K_M.gguf" -p 512 -n 128 -d 4096 -ngl 999 -r 3 -o json > bench.json
```

The first two commands request full GPU placement and three repetitions. Use `--cpu` for CPU only (`-ngl 0 -dev none` instead of `-ngl 999` for direct llama-bench), `--threads N` (1–1024) or `--repetitions N` (1–20). The runner accepts a single local `.gguf` path without commas and stops after 30 minutes. Ensure sufficient memory for the model and context. Save stdout as UTF-8 JSON; in Windows PowerShell 5 use `| Set-Content -Encoding utf8 bench.json` instead of `> bench.json`.

**Keep the raw file private.** It may contain full paths, CPU/GPU names, build information and timestamps. In the report, expand **Benchmarks** and import the JSON array (≤1 MB, ≤256 rows). The browser keeps only parsed results in memory; clear them with **Clear** or reload. Each row shows its own measured tokens/s. `pp` measures prompt processing, `tg` generation and `pg` a combined test. Tokenization and sampling are excluded.

### Comparing results

Only generation of 128 tokens at a prefilled depth of 4096 with FP16 KV cache and one user is compared with the 4K estimate. The percentage is relative to the estimated midpoint. Measurements do not change the estimate. The comparison requires:

- A catalog model with a GGUF basename matching its repository name and quantization, e.g. `Qwen3-4B-Q4_K_M.gguf`. The architecture, parameter size and format in `model_type` must agree. Currently supported profiles cover dense Qwen3, Qwen2.5 Coder, Llama 3.1–3.3 and Gemma 3 with recognized Q2/Q3/Q4 formats. The estimator uses the bit width; each row preserves the exact variant.
- A matching catalog CPU or the same active catalog GPUs, including repeated cards. Custom hardware and ambiguous desktop/mobile names such as GeForce GTX 1070 stay local even if you manually select the desktop card. CPU runs use one CPU; llama-bench does not report RAM speed or channel count.
- GPU placement requires full layers, automatic device selection and the default layer split. Disable automatic memory fitting: a nonzero `fit_target` or `fit_min_ctx` can change placement. These runs, explicit device subsets, ambiguous variants, partial or expert offload and incomplete metadata stay local.
- A numeric llama.cpp build, thread count and recognized backend. Compiler options, drivers, actual layer distribution, memory settings, thermals and exact weights can affect performance. Names and metadata cannot prove file identity. Never relabel a private model to force a match.

### Contribute through a GitHub pull request

1. For a matching run, choose **Preview contribution**. Check the model, quantization, active devices, build, backend, threads, token counts and rate against your run. Only contribute your own real measurements. If anything differs, stop.
2. **Download sanitized JSON** saves only the preview. The app makes no submission. Check the public fields again; even a hardware configuration may identify you.
3. On GitHub, fork this repository, create a branch and append the downloaded object to the array in [`benchmarks/community.json`](../benchmarks/community.json). Keep existing objects. Do not attach the raw file, logs or screenshots. Open **Pull requests → New pull request → compare across forks**. GitHub publicly attributes the contribution to your account.
4. The benchmark workflow checks the schema, catalog values and duplicates. Maintainers review provenance in the PR. Validation cannot establish that a run occurred. The database starts empty and receives only reviewed submissions.

## 简体中文

请先准备可信的本地 GGUF 文件，并确保 `PATH` 中已有支持 `-d` 的新版 [llama-bench](https://github.com/ggml-org/llama.cpp/tree/master/tools/llama-bench)。工具不会安装软件或下载权重。在私有目录中任选上方一条命令运行，替换为真实模型路径。重定向会覆盖同名文件。

前两条命令默认请求全 GPU 部署、重复 3 次。纯 CPU 请加 `--cpu`（直接使用 llama-bench 时，将 `-ngl 999` 替换为 `-ngl 0 -dev none`）。可指定 `--threads N`（1–1024）和 `--repetitions N`（1–20）。工具仅接受一个不含逗号的本地 `.gguf` 路径，超时为 30 分钟。请预留足够内存。输出需为 UTF-8 JSON；Windows PowerShell 5 请用 `| Set-Content -Encoding utf8 bench.json` 替代 `> bench.json`。

**请勿公开原始文件。** 其中可能含完整路径、硬件名称、构建信息和时间戳。在报告中展开「实测对比」，导入 JSON 数组（最多 1 MB、256 条）。浏览器仅在内存中保留解析结果，点击「清除」或刷新即可移除。每条记录单独显示实测速度。`pp` 表示提示词处理，`tg` 表示生成，`pg` 表示混合测试；耗时不含分词和采样。

### 对比条件

仅将单用户、FP16 KV 缓存、预填充 4096 个 Token 后生成 128 个 Token 的结果与 4K 估算对比。百分比相对估算中值计算，实测不会更改估算。

- 文件名应对应目录中仓库名及量化格式，如 `Qwen3-4B-Q4_K_M.gguf`。架构、参数规模和量化描述必须吻合。当前可识别部分稠密 Qwen3、Qwen2.5 Coder、Llama 3.1–3.3 和 Gemma 3 的 Q2/Q3/Q4 格式。估算按位宽匹配，每条记录保留具体量化格式。
- 必须匹配目录中的 CPU 或实际使用的显卡型号及数量，包括同型号多卡。自定义硬件及台式机版与移动版同名的显卡（如 GeForce GTX 1070）的记录仅在本机展示，手动选择台式机版也无法导出。纯 CPU 限单颗处理器；llama-bench 不报告内存频率和通道数。
- GPU 需全部层上卡、自动选择设备并使用默认分层切分。请关闭自动内存适配：`fit_target` 或 `fit_min_ctx` 任一非零都可能改变部署方式。此类记录及指定设备子集、型号有歧义、部分卸载、专家卸载或信息不全的记录仅在本机展示。
- 需有 llama.cpp 数字构建号、线程数和可识别的后端。编译选项、驱动、实际分层、内存设置、温度和权重均可能影响结果。名称和元数据无法证明文件身份，请勿为匹配而重命名私有模型。

### 通过 GitHub 拉取请求贡献

1. 对匹配记录点击「预览贡献数据」。核对模型、量化、实际使用的设备、构建号、后端、线程、Token 数和速度。仅贡献自己的真实测量，有疑问请停止。
2. 「下载脱敏 JSON」仅保存预览内容，应用不会自动提交。请再次确认公开字段，硬件组合也可能暴露身份。
3. 在 GitHub 派生此仓库，新建分支，将下载的对象追加至 [`benchmarks/community.json`](../benchmarks/community.json) 数组，保留原有记录。请勿附上原始文件、日志或截图。选择 **Pull requests → New pull request → compare across forks** 发起拉取请求。GitHub 会公开显示贡献账号。
4. 自动检查会验证结构、目录数据及重复项。维护者通过拉取请求审核来源，程序无法证明测试确实发生。数据库初始为空，仅收录审核通过的贡献。
