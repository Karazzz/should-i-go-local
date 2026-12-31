# Quick reference · 快捷查阅

Open **Quick reference** in the top bar. Search by name or repository, or choose a provider. Expand a model to see GPUs with enough memory, then filter by GPU name, brand or VRAM. Existing links such as `reports/Qwen/Qwen3-4B/` open the selected model.

The table uses the [calculator](methodology.md) with one board and one user. It lists the highest estimated quantization that fits at 4K, up to Q4. Q2 and Q3 may also appear. Check runtime support and measure speed on your own device. The separate SVG badges count Q4 fits at 4K only.

The CLI and library also support `recommend(parts, catalog)` for a 4K context, Q3 or higher and at least 5 tokens/s for one user.

## 简体中文

点击顶部的「快捷查阅」，按模型名称、仓库或厂商筛选。展开模型后，可以按显卡名称、品牌或显存容量查找。原有的 `reports/Qwen/Qwen3-4B/` 等链接会直接展开对应模型。

表格按单卡、单人[估算](methodology.md)，仅列出能在 4K 上下文下容纳模型的显卡，显示最高可用量化等级（上限为 Q4）。部分显卡仅能容纳 Q2 或 Q3。请在本机确认软件支持和实际速度。独立的 SVG 徽章仅统计满足 Q4、4K 条件的显卡。

命令行和程序库支持 `recommend(parts, catalog)`，按单人、4K 上下文、至少 Q3 和 5 tok/s 筛选。
