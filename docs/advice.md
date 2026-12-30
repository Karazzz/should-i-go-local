# Model picks & GPU planner · 模型推荐与显卡规划

## English

**Find models** checks the current hardware. **Plan GPUs** starts with any target, including an imported checkpoint or one that cannot run on the current rig. An empty rig opens in planner mode. Selecting a target here only previews it. **Pick** selects a model; **Apply** sets the displayed hardware and model. Both carry the deployment and concurrent users into the report.

Both views use the existing estimator. Each user needs a separate context cache. Speed is the estimated decode range at **4,096 tokens per user**; the minimum speed filter compares its unrounded midpoint. The context filter checks available capacity independently, capped at the model's native limit. Longer prompts can slow generation. Quantization follows the estimator's highest fitting precision at 4K, with a minimum of Q4 by default in the panel. Q3+ also allows Q3. The estimator does not try lowering precision just to extend context.

### How picks work

- `recommend(parts, catalog)` in `src/advice/rank.ts` returns all eligible estimates for one user at Q3 or better, at least 4K context and 5 tok/s. The browser shows up to three picks under the chosen limits. Both omit unknown speeds, insufficient memory, “No” grades and mixed-vendor GPU splits/offloads.
- Each model appears once. If the default placement misses a limit, **Find models** tries a GPU split when available and checks all limits again. A split can provide more context per user while reducing decode speed.
- Balanced order favors “Yes”, then higher precision, at least 15 tok/s, larger Q4 file, longer usable context and faster decode. Speed, context and size priorities move the chosen metric first. Concurrency ranks estimates that support at least two sessions and the selected user count by the estimator’s Q4, 4K, 15 tok/s session count. Conditional estimates lack that count.
- Coding matches `Code` or `Coder` as a separate token in the checkpoint name. Chinese includes the six original dense [Qwen3 models](https://qwenlm.github.io/blog/qwen3/) (0.6B through 32B) with documented Chinese support. These are narrow discovery filters. File size and task labels do not establish answer quality.

### How GPU plans work

The planner checks the current setup first, including default CPU or RAM offload when viable. Changed setups require single-GPU or split execution. It keeps the CPUs and tests adding up to four identical GPUs from the same vendor as the installed cards, or switching to a set of one to four identical GPUs, reusing matching cards. Industrial modules are excluded; server families are opt-in. The search is bounded and can miss other combinations.

Fewest changes prioritizes retaining installed parts, then adding fewer cards. Lowest watts uses the sum of selected parts’ published ratings when known. Fastest uses estimated per-user speed. Equal winners share labels. These comparisons use neither prices nor electricity rates. Check slots, PSU, cooling, drivers, interconnects and runtime support separately. Multi-GPU plans depend on working model splitting. Benchmark locally before buying hardware.

## 简体中文

**推荐模型**按现有硬件筛选。**规划显卡**可选择任何目标，包括导入的模型或当前设备无法运行的模型。空配置默认显示规划器。选择目标只预览结果；点击**选择**会选中模型，点击**应用**会同时更新硬件和模型。报告沿用推荐的部署方式和并发人数。

两种模式都复用现有估算器。每位用户需要独立的上下文缓存。速度区间按**每人 4096 个 token** 估算，筛选使用未取整的生成速度中值。上下文筛选单独检查可用容量，且不超过模型原生上限。长输入可能降低生成速度。估算器采用 4K 下能容纳的最高量化精度，面板默认要求 Q4，选 Q3+ 也接受 Q3。不会专为延长上下文而主动降低量化精度。

### 推荐规则

- `src/advice/rank.ts` 的 `recommend(parts, catalog)` 返回单人、至少 Q3、4K、5 tok/s 的全部合格估算。网页按所选条件最多展示三个结果。速度未知、容量不足、评级为“No”、跨厂商显卡切分或卸载的结果均排除。
- 每个模型只列出一次。如果默认部署方式未满足筛选条件，**推荐模型**会在支持跨卡切分时尝试切分，并重新检查全部条件。切分可以增加每人的可用上下文，但可能降低生成速度。
- 综合推荐依次优先考虑“Yes”评级、更高量化精度、速度至少 15 tok/s、更大的 Q4 文件、更长的可用上下文和更快的生成速度。速度、上下文和大小模式将对应指标提前。并发模式按估算器在 Q4、4K、15 tok/s 下的会话数排序，须支持至少两人且满足所选人数；条件性估算没有此项数据。
- 编程按模型仓库名中的独立 `Code` 或 `Coder` 标签筛选。中文仅覆盖[初代 Qwen3](https://qwenlm.github.io/blog/qwen3/) 中明确支持中文的六款稠密模型（0.6B 至 32B）。筛选范围有限，文件大小和任务标签均不能证明回答质量。

### 显卡规划规则

先检查当前配置，包括可行的默认 CPU 或内存卸载方案。调整硬件后要求单卡运行或跨卡切分。保留 CPU，尝试加装至多四张与现有显卡同厂商的新卡，或改用一至四张同型号显卡并复用匹配的旧卡。新增显卡须同型号。排除工业模块，服务器系列需主动勾选。搜索范围有限，可能遗漏其他可行组合。

最少改动优先保留已有部件，再减少加装数量。最低功耗比较所选部件已知的标称功率总和，最快方案比较每人估算速度。同一方案可获得多个标签。比较不使用硬件价格或电价。请另行核对插槽、电源、散热、驱动、互联与推理软件兼容性。多卡方案依赖模型切分支持，购置前建议实测。
