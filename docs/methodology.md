# How the estimates work / 计算方法

## Memory and speed / 容量与速度

The [estimator](../src/setup/performance.ts) uses decimal GB and a 4,096-token starting window. It reserves 1 GB per GPU device and 6 GB of system memory in total. Each installed CPU starts with 32 GB of editable RAM. Empty slots contribute no capacity, power or cost. Check physical sockets, motherboard, memory population, power supply and runtime compatibility separately.

One [MI250 or MI250X](gpu-sources.md) occupies one slot and contributes its price and power once. ROCm exposes two devices, each with 64 GB and 1,600 GB/s. Single GPU placement has 63 GB usable; a split across both devices has 126 GB usable.

The calculator tries [recorded GGUF sizes](model-sources.md) in Q4, Q3, Q2 order, skipping missing levels. Q1 and higher precisions are available for comparison. If an import only has files outside that range, compare the supplied files; if there are no files, show an estimated Q4 only. Library callers supplying a custom model without a `variants` field retain the older 80% and 63% estimates for Q3 and Q2.

Both charts include weights, each user's KV cache and the participating devices' reserves. The first holds context at 4K per user, the second holds the automatic quantization fixed. Green leaves at least 10% of usable memory free, yellow leaves less, and red exceeds the budget. The dashed line shows installed capacity when in range. These colors describe capacity independently of the quality and speed verdict. 1M = 1,048,576 tokens.

The FP16 KV cache uses `4 × layers × KV heads × head dimension` bytes per token unless the catalog specifies `kvBytes`. The model list assumes one user and prefers the largest GPU, then a split across GPUs, then RAM. The report lets you choose a placement and 1, 2, 4 or 8 users. Changing the user count keeps that placement. Each user needs a 4K cache, while the weights are stored once. Divide the remaining memory equally between users and cap each context at the model limit.

CPU-only uses just system RAM. A split distributes layers in proportion to usable VRAM. RAM offload targets at least 25% of weights in RAM, limited by the RAM available, moving more if needed to fit the 4K caches. Expert offload is available for MoE models with both CPU memory and a GPU.

Decode time per token is estimated by adding the time for each participating device to read its active weights and 4K cache. CPU bandwidth uses `MT/s × channels × 0.008` GB/s, using the slowest populated socket. Apply factors of 0.75 for multiple GPUs, 0.7 for GPU/RAM offload and 0.65 for mixture-of-experts (MoE). The range is 30–65% of that bandwidth ceiling. Missing bandwidth or uncertain expert placement across RAM and GPU leaves speed unknown. These are planning assumptions; measure the actual backend, especially for mixed hardware.

Assume no batching gains: each user reads the active weights and their own cache for every generated token. Grade using the unrounded per-user midpoint. Q2 or lower, failure to fit 4K per user or under 5 tokens/s per user gives **No**. From 5 to below 15 is slow, 15 is usable, 50 is fast. **Yes** means all three gauges are green: Q4 or higher, at least 75% of native context per user and at least 50 tokens/s per user. Other cases give **Maybe**. Uncertainty can limit software recommendations but cannot downgrade three green gauges.

DiffusionGemma generates blocks of text. It has a capacity estimate only; the per-token speed formula does not apply. The [task table](../src/verdict/Recommendations.tsx) lists minimum speed, context, precision and, for selected tasks, approximate Q4 model size. These are suggested starting points. Gray also covers cases with insufficient data. Software links remain available for checking current support.

每个 GPU 设备预留 1 GB、系统内存共预留 6 GB。MI250 和 MI250X 每个模块只计一次购置费和功耗。ROCm 将其识别为两个独立的 64 GB 设备，单卡部署可用 63 GB，跨设备切分可用 126 GB。

初始按单人估算，可选择部署方式和 1、2、4 或 8 人并发。纯 CPU 只使用系统内存，跨卡按可用显存比例分层。内存卸载默认尝试将至少 25% 的权重放到内存，受可用内存限制，显存不足时增加卸载量。混合专家模型使用内存卸载时，需要实测专家分布和速度。

多人共享一份权重，各自预留 4K 缓存，按实际文件依次尝试 Q4、Q3、Q2，跳过缺失档位。柱高包含权重、所有用户的缓存和设备预留。绿、黄、红分别表示可用容量还剩至少 10%、剩余不足 10%、容量不足。1M 等于 1,048,576 个词元。剩余缓存空间和生成速度按人数均分，暂不计入批处理加速。Q2 及以下、无法为每人提供 4K 上下文或每人低于 5 tok/s 均为 **No**。至少 Q4、每人可用上下文达到原生上限的 75%、每人至少 50 tok/s 时为 **Yes**。其余为 **Maybe**。判定使用未舍入的数值。

## Hardware settings / 硬件设置

The setup estimate uses 70% of installed rated watts, rounded to a whole watt, times daily hours (initially two), times 30, divided by 1,000 and multiplied by the tariff per kWh. It excludes idle draw and unlisted parts.

Only new purchases contribute to the hardware total. Missing prices leave the total unknown. Prices convert at a fixed 7.5 CNY per USD. Prices and electricity do not affect the performance grade.

第一步按标称功耗的 70%、每天默认 2 小时、每月 30 天估算电费。已有件不计购置费，新购件缺价时总价显示为「—」。使用固定汇率 1 美元兑 7.5 元人民币。价格和电费不影响性能结论。
