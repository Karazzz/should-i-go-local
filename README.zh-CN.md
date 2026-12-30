# 我该在本地跑 AI 吗？

[English](README.md) · [本机运行](#本机运行) · [CLI 与 MCP](docs/cli.md) · [贡献实测](docs/benchmarks.md)

**我的电脑能跑哪些模型？想跑更大的模型，要换什么显卡？** 拖拽装机，估算每人的可用上下文和生成速度，再把可复现的配置贴到 GitHub。估算无需登录、密钥或下载模型。

![搭建 RTX 4090 主机、挑选模型、生成报告和分享卡片](docs/share-demo.gif)

## 试用配置

1. **你的本地配置**：点选或拖入硬件，拖回列表或点 × 移除。默认已有设备，初始 1 个 CPU 插槽、2 个 GPU 插槽。显卡插槽用完后，继续点选显卡即可自动扩展。点「＋ CPU」添加第二个插槽，「＋ GPU」可预留空槽。请核对每颗 CPU 的实际内存参数。填电价即时估算月电费，默认每天运行 2 小时。
2. **你想运行的本地模型**：可单选或多选供应商，再手动选一个模型。点击 **我该在本地跑 AI 吗？**，选择部署方式和并发人数（1、2、4 或 8 人）。报告会重新估算量化等级、每人的可用上下文和生成速度。三项全绿即为 **Yes**。推荐的软件和场景带绿色对勾，其余灰显，悬停或点按可查看依据。

模型默认按发布日期从新到旧排列。用「排序方式」选择比较项，点击旁边的箭头反转顺序。「模型大小（Q4）」比较权重文件大小；「所需内存」比较当前配置下运行 4K 上下文的估算总容量，包含缓存和预留空间。排序会保留已选模型。灰色模型需要先装入硬件或增加容量。

- **检测显卡**：浏览器能读取型号时会列出候选，请手动确认显存。[本机 CLI](docs/cli.md) 还可检测 CPU、内存和多卡。
- **[模型推荐与显卡规划](docs/advice.md)**：按速度、量化、上下文和并发筛选，比较改动最少、功耗最低和速度最快的方案。购买前请另行检查主板、电源、散热及软件兼容性。
- **[从 Hugging Face 导入](docs/hub.md)**：在模型列表底部粘贴公开仓库 ID 或链接，确认后读取元数据。展开报告中的「在本地运行」可复制启动命令，执行前请核对。
- **实测对比**：导入 [llama-bench JSON](docs/benchmarks.md) 并对照估算与匹配的社区数据。社区库初始为空，欢迎贡献脱敏后的真实测量。

## 分享到 GitHub

生成报告后点击「分享配置」。复制的链接包含硬件规格、模型、部署方式和并发人数。收到链接的人可以「复制为我的配置」，独立改装。持有链接的人都可读取分享内容，价格、自定义部件名、实测记录不会写入链接。

「README 徽章」直接复制 Markdown。「保存 PNG」下载 1200 × 630 卡片。在「更多选项」中可以保存 SVG，或复制卡片 Markdown 并将 PNG 放在 README 同目录。模型作者可以使用「模型徽章」让读者用自己的硬件试跑估算。公开 HTTPS 站点的内置模型徽章随部署更新，显示估计能容纳 Q4、4K 上下文的显卡数量。本机链接仅用于本地预览。

站点根地址后加 `?model=Qwen/Qwen3-4B` 可直接选中模型；`reports/Qwen/Qwen3-4B/` 可查逐卡估算。添加第 5 个 GPU 插槽还会出现长脖子小狗。

## 本机运行

使用 Node.js 24，在项目目录执行：

```sh
npm ci
npm run build:public
npm start
```

`npm start` 自动检测硬件并打开本机页面。`node lib/cli.mjs --recommend` 输出终端推荐。开发界面用 `npm run dev`，预览含兼容性报告的静态站点用 `npm run preview`。`npm test` 运行单元测试；构建后用 `npm run e2e` 运行浏览器测试，Windows 默认使用 Edge，其他系统先执行 `npx playwright install chromium`。

`npm pack` 在本地生成包含 CLI 和 TypeScript 类型的 ESM 包。可用 `npx --offline --yes --package=./should-i-go-local-0.1.0.tgz should-i-go-local --help` 验证。包保持私有，无需从注册表安装。[Pages、独立程序、模型更新与发布检查](docs/publishing.md)。

[隐私](docs/privacy.md) · [计算方法](docs/methodology.md) · [硬件数据贡献](docs/contributing-data.md)

来源：[CPU](docs/cpu-sources.md) · [GPU](docs/gpu-sources.md) · [TechPowerUp](docs/techpowerup-sources.md) · [图片及许可说明](docs/photo-sources.md) · [模型](docs/model-sources.md)

项目代码采用 [MIT](LICENSE)。参见[第三方声明](THIRD_PARTY.md)。公开构建使用示意图，排除厂商照片和模型权重。
