# Should I Go Local? 我该本地部署吗？

[English](README.md) · **[在自己电脑上运行](#在自己电脑上运行)** · [计算方法](docs/methodology.md) · [CLI 与 MCP](docs/cli.md)

**我的电脑能跑哪些模型？想跑更大的模型，要换什么显卡？** 来这里看看你该不该本地部署！无需登录、密钥或下载模型。

**已经下载了项目？** 在项目文件夹里先运行一次 `npm ci`，再运行 **`npm run dev`**，用浏览器打开终端里 `Local:` 后面的网址。

![添加 RTX 4090，选择 Qwen3 8B，查看速度与上下文估算，保存 PNG 或复制 HTML 配置卡](docs/share-demo.zh-CN.gif)

## 在自己电脑上运行

### 方法一：让 AI 助手帮你启动

如果你的 AI 助手能访问这个仓库，也能在你电脑上执行命令，直接把下面这段话发给它：

```text
请把 https://github.com/Karazzz/should-i-go-local 下载到我电脑上的新文件夹。
检查是否已安装 Node.js 24 或更高版本，如果没有，先帮我安装。
进入项目文件夹，依次运行 npm ci 和 npm run dev，保持服务运行。
用浏览器打开终端显示的 Local 网址。不用下载任何 AI 模型。
```

### 方法二：自己动手

1. 安装 [Node.js 24 或更高版本](https://nodejs.org/zh-cn/download)，安装时会自带 `npm`。
2. 打开 [GitHub 项目页](https://github.com/Karazzz/should-i-go-local)，点绿色的 **Code → Download ZIP**。如果看到 404，请先登录有访问权限的 GitHub 账号。解压后，打开能看到 `package.json` 的文件夹。
3. **在这个文件夹里打开终端**。Windows：在文件资源管理器的地址栏输入 `cmd`，按回车。macOS 或 Linux：打开终端，输入 `cd` 和一个空格，把文件夹拖进终端，按回车。
4. 逐行运行下面两条命令。第一条安装项目依赖，等它执行完，再运行第二条启动网页。

```sh
npm ci
npm run dev
```

用浏览器打开终端里 **`Local:`** 后面的网址，通常是 `http://localhost:5173/`。使用时保持终端开着，结束时按 **Ctrl+C**。**下次只需在同一个文件夹里运行 `npm run dev`。**

## 分享结果

生成报告后点 **「分享配置」**，在本机就能生成两种配置卡：

- **保存 PNG**：下载一张 1200 × 630 的配置图，直接发给朋友。
- **复制 HTML**：把代码粘贴到网页的 HTML 编辑器里，就能显示深绿色配置卡。也可以直接粘贴到 GitHub README 或 Issue 的空行下方，不要加代码围栏。GitHub 会去掉内联样式，保留完整表格和项目链接。

<details>
<summary>查看 HTML 配置卡在 GitHub 上的效果</summary>

<table>
  <thead>
    <tr><th><a href="https://github.com/Karazzz/should-i-go-local">Should I Go Local?</a></th><th>Yes 😎</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">硬件</th><td>RTX 4090</td></tr>
    <tr><th scope="row">模型</th><td>Qwen3 8B · Q4</td></tr>
    <tr><th scope="row">部署方式</th><td>单卡推理 · 1 人</td></tr>
    <tr><th scope="row">总显存</th><td>24 GB</td></tr>
    <tr><th scope="row">系统内存</th><td>—</td></tr>
    <tr><th scope="row">每人上下文</th><td>32K</td></tr>
    <tr><th scope="row">每人预计速度 · 4K</th><td>53–114.9 tok/s</td></tr>
  </tbody>
</table>

</details>

两种卡片都不含本机地址、价格、自定义硬件名称或实测记录。分享前请核对硬件和模型信息。

如果它帮你决定了要不要升级电脑，欢迎点个 **Star**，下次想试新模型时方便找回来。

<details>
<summary>比较硬件、模型和电费</summary>

- 点选或拖入硬件。在机箱图或槽位列表里，拖到高亮的同类槽位即可移动或互换，设置随硬件保留。拖回硬件库或点 × 移除。显卡槽位用完会自动扩展，也可以点「＋ CPU」添加第二个插槽，点「＋ GPU」预留显卡槽位。
- 硬件默认设为已有。填入每度电价和每天运行时长，即可估算月电费。默认每天运行 2 小时。
- 模型默认按发布日期从新到旧排列。可按供应商筛选，或按「模型大小（Q4）」比较权重文件，按「所需内存」比较 4K 上下文下包含缓存和预留空间的总容量。点箭头反转顺序。也可以[从 Hugging Face 导入公开模型的元数据](docs/hub.md)。
- 切换部署方式或并发人数（1、2、4 或 8 人），比较每人可用的上下文和生成速度。三项全绿即为 **Yes**。推荐的软件和场景带绿色对勾。「立即运行」提供安装步骤和命令。
- 试试添加第 5 个显卡槽位，还有个小彩蛋。

</details>

<details>
<summary>开发工具、测试与发布</summary>

执行 `npm ci` 后，运行 `npm run build:public` 生成静态站点、显卡兼容性报告和 [CLI](docs/cli.md)。构建后，`npm start` 自动检测硬件并打开本机页面，`node lib/cli.mjs --recommend` 输出终端推荐，`npm run preview` 预览静态站点。站点根地址后加 `?model=Qwen/Qwen3-4B` 可直接选中模型；`reports/Qwen/Qwen3-4B/` 可查逐卡估算。

`npm test` 运行单元测试；构建后用 `npm run e2e` 运行浏览器测试，Windows 默认使用 Edge，其他系统先执行 `npx playwright install chromium`。

`npm pack` 在本地生成包含 CLI 和 TypeScript 类型的 ESM 包。可用 `npx --offline --yes --package=./should-i-go-local-0.1.0.tgz should-i-go-local --help` 验证。包保持私有，无需从注册表安装。[Pages、独立程序、模型更新与发布检查](docs/publishing.md)。

</details>

## 数据来源与贡献

[隐私](docs/privacy.md) · [计算方法](docs/methodology.md) · [贡献硬件数据](docs/contributing-data.md) · [贡献实测](docs/benchmarks.md)

来源：[CPU](docs/cpu-sources.md) · [GPU](docs/gpu-sources.md) · [TechPowerUp](docs/techpowerup-sources.md) · [图片及许可说明](docs/photo-sources.md) · [模型](docs/model-sources.md)

项目代码采用 [MIT](LICENSE)。参见[第三方声明](THIRD_PARTY.md)。公开构建使用示意图，排除厂商照片和模型权重。
