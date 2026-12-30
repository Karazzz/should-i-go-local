# Privacy / 隐私

The estimator uses local catalogs. **Detect GPU** reads the WebGL renderer on request. The local CLI can pass hardware facts to its loopback page; keep that startup URL private. The app does not request chat history, credentials or bills. Reset clears the current build and URL. Refreshing a shared link restores the linked selection.

**Share build** uses a readable, versioned URL fragment, not encryption. The fragment stays out of HTTP requests, but anyone with the link, browser history or clipboard can see the hardware configuration, model ID, deployment and user count. Custom part names are replaced with generic names. Prices, ownership, tariffs and benchmark records are excluded. Model-only URLs put the repository name in a query parameter visible to the host. Rendering an embedded Markdown badge contacts Shields.io with its public label. Downloaded cards are static snapshots.

**Confirm import** requests [Hugging Face metadata](hub.md) for a public model. [Benchmark files](benchmarks.md) are processed locally. Contributing a sanitized record on GitHub is a separate, public action. Review [CLI and MCP](cli.md) before connecting a third-party client.

External links open third-party sites. Following an eBay link sends the part name, including any custom name, as a search term. Results are for manual comparison and do not set prices. TechPowerUp links open individual product pages where known. Clicking “TechPowerUp search” sends the name to Google for a search limited to the relevant TechPowerUp database.

估算使用本地目录，无需聊天记录、登录凭证或账单。点击「检测显卡」才查询 WebGL 渲染器。命令行启动网址含本机配置，请勿转发。重置会清除当前配置和网址参数；刷新分享链接会恢复链接中的配置。

「分享配置」使用可解码的网址片段，不加密。片段不会随 HTTP 请求发送，但能看到链接、剪贴板或浏览记录的人可读取硬件规格、模型 ID、部署和并发人数。自定义部件名称会匿名化，购买状态、价格、电价和实测记录不会写入链接。纯模型链接的查询参数对站点可见。展示 Markdown 徽章时会向 Shields.io 请求公开标签。下载的图片是静态快照。

「确认导入」会读取 [Hugging Face 公开元数据](hub.md)。[跑分文件](benchmarks.md)在本机处理，只有你主动向 GitHub 提交脱敏记录时才会公开。连接外部客户端前请查看 [CLI 和 MCP 说明](cli.md)。

外部链接会打开第三方网站。点击「eBay 最新成交」会将型号（包括自定义名称）作为搜索词发送给 eBay。结果供手动参考，页面不会自动读取成交价。已确认的 TechPowerUp 链接直接打开产品页；点击「搜索 TechPowerUp」会将型号发送给 Google，搜索范围限定为相应的 TechPowerUp 硬件数据库。
