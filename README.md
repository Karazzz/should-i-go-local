# Should I Go Local?

## [直接在线使用（简体中文）](https://www.karazdigital.com/go-local/?lang=zh) · [Try it online (English)](https://www.karazdigital.com/go-local/)

无需安装，选好 CPU 和显卡就能查看可运行的模型。

No installation needed. Choose your CPU and GPU to see which models you can run.

[![No Claude](https://img.shields.io/badge/NO-CLAUDE-d97757?style=for-the-badge&logo=anthropic&logoColor=white)](#declaude)
[![Go Local](https://img.shields.io/badge/GO-LOCAL-16a34a?style=for-the-badge&logo=ollama&logoColor=white)](#declaude)
![GPUs: 268](https://img.shields.io/badge/GPUs-268-087552) ![CPUs: 199](https://img.shields.io/badge/CPUs-199-087552) ![Models: 109](https://img.shields.io/badge/Models-109-087552)

<details name="language">
<summary><strong>简体中文</strong></summary>

**A➗改变了游戏规则，或许是时候拥有自己的算力了。** 你的电脑现在能跑哪些模型？想跑更大的模型，要换什么显卡？用Should I Go Local一站式搞定！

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

两种卡片都不含本机地址、价格、自定义硬件名称或实测记录。分享前请核对硬件和模型信息。

如果它帮你决定了要不要升级电脑，欢迎点个 **Star**，下次想试新模型时方便找回来。

## 数据来源与贡献

[隐私](docs/privacy.md) · [计算方法](docs/methodology.md) · [贡献硬件数据](docs/contributing-data.md) · [贡献实测](docs/benchmarks.md)

来源：[CPU](docs/cpu-sources.md) · [GPU](docs/gpu-sources.md) · [TechPowerUp](docs/techpowerup-sources.md) · [图片及许可说明](docs/photo-sources.md) · [模型](docs/model-sources.md)

项目代码采用 [MIT](LICENSE)。CPU 数据集的改编部分按 [AGPL v3](LICENSES/AGPL-3.0.txt) 分发，其他数据与图片条款见[第三方声明](THIRD_PARTY.md)。

</details>

<details name="language" open>
<summary><strong>English</strong></summary>

**Anthropic changed the rules.
Maybe it's time to own your compute.** What models can you run? How to upgrade your build? Find out with should-i-go-local!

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

Both cards omit local URLs, prices, custom part names and benchmark records. Review the hardware and model details before sharing.

If this helped you decide whether to upgrade, **star this repository** so you can find it for your next model.

## Sources and contributions

[Privacy](docs/privacy.md) · [Calculation method](docs/methodology.md) · [Contribute hardware](docs/contributing-data.md) · [Contribute a benchmark](docs/benchmarks.md)

Sources: [CPUs](docs/cpu-sources.md) · [GPUs](docs/gpu-sources.md) · [TechPowerUp](docs/techpowerup-sources.md) · [Images and licensing](docs/photo-sources.md) · [Models](docs/model-sources.md)

Project code: [MIT](LICENSE). The CPU dataset adaptation is distributed under [AGPL v3](LICENSES/AGPL-3.0.txt). See [third-party notices](THIRD_PARTY.md) for other data and image terms.

</details>
