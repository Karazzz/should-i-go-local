# Distribution / 发布

1. **Source.** Review `LICENSE`, `THIRD_PARTY.md` and `docs/photo-sources.md`. Include approved `public/hardware/*.webp` files in Git with their mappings. Exclude raw captures, private benchmark JSON and `.env` files. `npm run build:public` still uses illustrations and validates its output. Publish only `dist/` as the site.
2. **Optional Pages deployment.** Sharing PNG or HTML cards requires no deployment. To host a copy, select GitHub Actions in Settings → Pages and run **Publish compatibility site**. Set `DEPLOY_PAGES=true` only if you want future pushes to `main` to deploy automatically.
3. **Local tools.** Run **Standalone local builds** to produce Windows, Linux and macOS artifacts. The optional `draft_tag` requires selecting the same existing `vX.Y.Z` tag for the run. That creates a draft release only. Review notices, checksums and platform signatures before publication. `npm run binary` builds the local platform; see [CLI](cli.md). `npm pack` makes the offline package, with registry publication disabled.
4. **Updates.** `npm run models:scan` reads public Hugging Face feeds and prints a limited list of unlisted candidates. `-- --propose` appends candidates and provenance in the current checkout. The **Propose new model reports** workflow runs manually, or Mondays with `SCAN_MODELS=true`. Enable GitHub Actions PR creation for that workflow. Check dates against the publisher, architecture, task, license, weights and quantization before merging. The site rebuilds reports and badges from the accepted catalog.
5. **Demo.** With Python, Pillow and the Playwright browser installed, run `node scripts/demo.mjs` after `npm run build:public` to record the same example in English (`docs/share-demo.gif`) and Chinese (`docs/share-demo.zh-CN.gif`).

## 简体中文

1. 核对许可证和第三方声明，已获准分发的 `public/hardware/*.webp` 与映射表一起提交到 Git，排除原始截图、原始跑分和环境文件。站点只部署 `npm run build:public` 生成的 `dist/`，该构建仍使用示意图。
2. **可选的 Pages 部署。** 分享 PNG 或 HTML 配置卡无需部署网站。如需自行托管，在 Settings → Pages 选择 GitHub Actions，手动运行 **Publish compatibility site**。仅在需要随 `main` 更新自动部署时设置 `DEPLOY_PAGES=true`。
3. 运行 **Standalone local builds** 生成 Windows、Linux 和 macOS 独立程序。默认只存构建产物；选择已有 `vX.Y.Z` 标签并填入同名 `draft_tag` 可生成 Release 草稿。发布前检查声明、校验值和签名。
4. `npm run models:scan` 只读扫描；追加 `-- --propose` 才修改目录。允许 Actions 创建 PR 后，可手动运行 **Propose new model reports** 或设 `SCAN_MODELS=true` 每周一运行。候选需审核发布日期、用途、许可、结构和量化来源。合并后重新部署会更新报告及徽章。
5. 安装 Python、Pillow 和 Playwright 浏览器后，依次运行 `npm run build:public` 和 `node scripts/demo.mjs`，即可用同一套示例配置录制英文和中文 README 动图。
