# Should I Go Local?

![GPUs: 268](https://img.shields.io/badge/GPUs-268-087552) ![CPUs: 199](https://img.shields.io/badge/CPUs-199-087552) ![Models: 109](https://img.shields.io/badge/Models-109-087552) ![Photos: 298](https://img.shields.io/badge/Photos-298-087552)

<details name="language">
<summary><strong>简体中文</strong></summary>

**我的电脑能跑哪些模型？想跑更大的模型，要换什么显卡？** 来这里看看你该不该本地部署！无需登录、密钥或下载模型。

**免安装版：** 从 [Releases](https://github.com/Karazzz/should-i-go-local/releases/latest) 下载适用于 Windows x64、Linux x64 或 macOS（Apple 芯片）的 ZIP，解压后运行其中的 `should-i-go-local-…` 程序。它会检测本机硬件并打开浏览器。程序未经发行者签名，系统可能提示安全警告。

**下载了源码？** 在项目文件夹里先运行一次 `npm ci`，再运行 **`npm run dev`**，用浏览器打开终端里 `Local:` 后面的网址。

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
2. 打开 [GitHub 项目页](https://github.com/Karazzz/should-i-go-local)，点绿色的 **Code → Download ZIP**。解压后，打开能看到 `package.json` 的文件夹。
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

项目代码采用 [MIT](LICENSE)。CPU 数据集的改编部分按 [AGPL v3](LICENSES/AGPL-3.0.txt) 分发，其他数据与图片条款见[第三方声明](THIRD_PARTY.md)。使用 `npm run dev` 可查看随源码提供的硬件实物图。免安装版和公开构建使用示意图，不包含厂商照片和模型权重。

</details>

<details name="language" open>
<summary><strong>English</strong></summary>

**Which models can my computer run? What GPU would I need for a bigger model?** Find out if you should go local! No sign-in, API key or model download required.

**No installation needed:** Download the ZIP for Windows x64, Linux x64 or macOS (Apple silicon) from [Releases](https://github.com/Karazzz/should-i-go-local/releases/latest). Extract it and run the `should-i-go-local-…` executable. It detects your hardware and opens your browser. Your OS may show a security warning because these builds have no publisher signature.

**Downloaded the source?** In the project folder, run `npm ci` once, then **`npm run dev`**. Open the address next to `Local:` in your terminal.

![Add an RTX 4090, select Qwen3 8B, check speed and context estimates, then save a PNG or copy an HTML card](docs/share-demo.gif)

## Run on your computer

### Option 1: Ask your AI assistant

Paste this into an assistant that can access the repository and run commands on your computer:

```text
Download https://github.com/Karazzz/should-i-go-local to a new folder on my computer.
Check for Node.js 24 or newer. If it's missing, help me install it first.
In the project folder, run npm ci, then npm run dev. Leave it running.
Open the Local URL in my browser. Don't download any AI models.
```

### Option 2: Start it yourself

1. Install [Node.js 24 or newer](https://nodejs.org/en/download). It includes `npm`.
2. On the [GitHub project page](https://github.com/Karazzz/should-i-go-local), click **Code → Download ZIP**. Extract the ZIP and open the folder containing `package.json`.
3. Open a terminal **in that folder**. On Windows, type `cmd` in File Explorer’s address bar and press Enter. On macOS or Linux, open Terminal, type `cd` followed by a space, drag the folder into the window and press Enter.
4. Run these commands one at a time. Wait for the first to finish.

```sh
npm ci
npm run dev
```

Open the **`Local:`** address printed in the terminal (usually `http://localhost:5173/`). Keep the terminal open while you use the app. Press **Ctrl+C** to stop it. **Next time, just run `npm run dev`** in the same folder.

## Share your result

Click **Share build** in your report. Both options work on your computer:

- **Save PNG** downloads a 1200 × 630 card you can send to a friend.
- **Copy HTML** gives you a dark green card to paste into a webpage’s HTML editor. For a GitHub README or issue, paste it after a blank line without code fences. GitHub strips inline styles and keeps the full table and project link.

<details>
<summary>Preview the HTML card on GitHub</summary>

<table>
  <thead>
    <tr><th><a href="https://github.com/Karazzz/should-i-go-local">Should I Go Local?</a></th><th>Yes 😎</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Hardware</th><td>RTX 4090</td></tr>
    <tr><th scope="row">Model</th><td>Qwen3 8B · Q4</td></tr>
    <tr><th scope="row">Deployment</th><td>Single GPU · 1 user</td></tr>
    <tr><th scope="row">Total VRAM</th><td>24 GB</td></tr>
    <tr><th scope="row">System RAM</th><td>—</td></tr>
    <tr><th scope="row">Context per user</th><td>32K</td></tr>
    <tr><th scope="row">Est. speed per user · 4K</th><td>53–114.9 tok/s</td></tr>
  </tbody>
</table>

</details>

Both cards omit local URLs, prices, custom part names and benchmark records. Review the hardware and model details before sharing.

If this helped you decide whether to upgrade, **star this repository** so you can find it for your next model.

<details>
<summary>Compare hardware, models and running costs</summary>

- Click or drag parts into the case. Drag between highlighted slots of the same type to move or swap parts with their settings. Drag back to the catalog to remove. Extra GPUs get slots automatically. **+ CPU** adds a second socket; **+ GPU** reserves a slot.
- Parts start as owned. Enter your electricity price and daily run time (default: two hours) to estimate monthly electricity costs.
- Models appear newest first. Filter by provider or sort by **Model size (Q4)** for weight files and **Memory needed** for a 4K context including cache and reserved space. The arrow reverses the sort. You can also [import public model metadata from Hugging Face](docs/hub.md).
- Change deployment or compare 1, 2, 4 or 8 concurrent users. Three green gauges mean **Yes**. Green checks mark recommended software and use cases. **Run it now** shows installation steps and commands.
- Try adding a fifth GPU slot for a surprise.

</details>

<details>
<summary>Developer tools, tests and publishing</summary>

After `npm ci`, run `npm run build:public` to generate the static site, GPU reports and [CLI](docs/cli.md). Then use `npm start` to scan hardware and open a local page, `node lib/cli.mjs --recommend` for terminal recommendations, or `npm run preview` to preview the site. Try `/?model=Qwen/Qwen3-4B` or `reports/Qwen/Qwen3-4B/` on that site.

`npm test` runs unit tests. Run `npm run e2e` after building (Edge on Windows; `npx playwright install chromium` elsewhere).

`npm pack` creates a local, self-contained CLI and typed ESM library. Try `npx --offline --yes --package=./should-i-go-local-0.1.0.tgz should-i-go-local --help`. The package is private; no registry install is required. [Pages, binaries, new-model PRs and release checks](docs/publishing.md).

</details>

## Sources and contributions

[Privacy](docs/privacy.md) · [Calculation method](docs/methodology.md) · [Contribute hardware](docs/contributing-data.md) · [Contribute a benchmark](docs/benchmarks.md)

Sources: [CPUs](docs/cpu-sources.md) · [GPUs](docs/gpu-sources.md) · [TechPowerUp](docs/techpowerup-sources.md) · [Images and licensing](docs/photo-sources.md) · [Models](docs/model-sources.md)

Project code: [MIT](LICENSE). The CPU dataset adaptation is distributed under [AGPL v3](LICENSES/AGPL-3.0.txt). See [third-party notices](THIRD_PARTY.md) for other data and image terms. Run `npm run dev` to see the hardware photos included with the source. Standalone and public builds use illustrations and exclude vendor photos and model weights.

</details>
