# Privacy / 隐私

The estimator uses local catalogs. On loopback the detection buttons can request CPU, memory and GPU details from the local development, preview or CLI server. Public pages check the WebGL renderer on request. Keep the CLI startup URL private. The app does not request chat history, credentials or bills. Reset clears the current build and URL. Refreshing a shared link restores the linked selection.

**Share build** creates PNG and HTML cards locally. They show hardware, model, deployment, user count and estimates. Custom parts use generic names. Prices, ownership, tariffs, benchmark records and local URLs are excluded. The HTML table links to the project repository and contains no scripts or external images. Review the card before sending it.

Older build links store the configuration in a readable URL fragment. Anyone with the link or browser history can read it. The fragment stays out of HTTP requests. Model-only URLs put the model repository name in a query parameter visible to the host.

**Confirm import** requests [Hugging Face metadata](hub.md) for a public model. [Benchmark files](benchmarks.md) are processed locally. Contributing a sanitized record on GitHub is a separate, public action. Review [CLI and MCP](cli.md) before connecting a third-party client.

External links open third-party sites. Following an eBay or Xianyu link sends the part name, including any custom name, as a search term. Results are for manual comparison and do not set prices. TechPowerUp links open individual product pages where known. Clicking “TechPowerUp search” sends the name to Google for a search limited to the relevant TechPowerUp database.

估算使用本地目录，无需聊天记录、登录凭证或账单。在本机回环地址上点击检测按钮时，页面可向本机开发、预览或命令行服务器读取 CPU、内存和显卡信息。公开网页仅在点击时读取 WebGL 渲染器。命令行启动网址含本机配置，请勿转发。重置会清除当前配置和网址参数；刷新分享链接会恢复链接中的配置。

「分享配置」在本机生成 PNG 和 HTML 配置卡，展示硬件、模型、部署方式、并发人数和估算结果。自定义部件使用通用名称。卡片不含价格、购买状态、电价、实测记录或本机地址。HTML 表格链接到项目仓库，不含脚本或外部图片。请在发送前核对卡片内容。

旧版分享链接把配置保存在可解码的网址片段中，能看到链接或浏览记录的人都可以读取。片段不会随 HTTP 请求发送。纯模型链接的查询参数包含模型仓库名，对站点可见。

「确认导入」会读取 [Hugging Face 公开元数据](hub.md)。[跑分文件](benchmarks.md)在本机处理，只有你主动向 GitHub 提交脱敏记录时才会公开。连接外部客户端前请查看 [CLI 和 MCP 说明](cli.md)。

外部链接会打开第三方网站。点击二手价格链接会将型号（包括自定义名称）作为搜索词发送给闲鱼（中文）或 eBay（英文）。闲鱼搜索可能仅显示挂牌价，实际成交价需在 App 内核实。页面不会自动读取价格。已确认的 TechPowerUp 链接直接打开产品页；点击「搜索 TechPowerUp」会将型号发送给 Google，搜索范围限定为相应的 TechPowerUp 硬件数据库。
