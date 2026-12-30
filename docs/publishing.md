# Distribution / 发布

1. **Source.** Review `LICENSE`, `THIRD_PARTY.md` and `docs/photo-sources.md`. Keep vendor photos, old photo-based captures, private benchmark JSON and `.env` files out of the repository. `.gitignore` only affects untracked files. `npm run build:public` uses drawn components and validates its output. Publish only `dist/` as the site.
2. **Pages.** Select GitHub Actions in Settings → Pages. Run **Publish compatibility site**. To deploy future pushes to `main`, set the repository variable `DEPLOY_PAGES=true`. The run summary includes ready-to-copy README links for the actual host. For another HTTPS host, set `VITE_SITE_URL` to the public app root with its subpath and `VITE_REPO_URL` to the GitHub repository URL at build time. Unknown hosts use the current page. Never distribute loopback links.
3. **Local tools.** Set the Actions variable `PUBLIC_SITE_URL` to the deployed URL so the bundled app makes public share links. Run **Standalone local builds** to produce Windows, Linux and macOS artifacts. The optional `draft_tag` requires selecting the same existing `vX.Y.Z` tag for the run. That creates a draft release only. Review notices, checksums and platform signatures before publication. `npm run binary` builds the local platform; see [CLI](cli.md). `npm pack` makes the offline package, with registry publication disabled.
4. **Updates.** `npm run models:scan` reads public Hugging Face feeds and prints a limited list of unlisted candidates. `-- --propose` appends candidates and provenance in the current checkout. The **Propose new model reports** workflow runs manually, or Mondays with `SCAN_MODELS=true`. Enable GitHub Actions PR creation for that workflow. Check dates against the publisher, architecture, task, license, weights and quantization before merging. The site rebuilds reports and badges from the accepted catalog.
5. **Demo.** With Python, Pillow and the Playwright browser installed, run `node scripts/demo.mjs` after `npm run build:public` to record `docs/share-demo.gif` using an example configuration.

## 简体中文

1. 公开前核对许可证和第三方声明，排除厂商照片、旧截图、原始跑分和环境文件。`.gitignore` 不会移除已跟踪文件。站点只部署 `npm run build:public` 生成的 `dist/`。
2. Settings → Pages 选择 GitHub Actions，手动运行 **Publish compatibility site**。设置仓库变量 `DEPLOY_PAGES=true` 可在 `main` 更新后自动部署。运行摘要提供真实 README 链接。其他主机在构建时设置 `VITE_SITE_URL`（含子路径的公开 HTTPS 根地址）和 `VITE_REPO_URL`（GitHub 仓库地址）。
3. 设置仓库变量 `PUBLIC_SITE_URL` 后运行 **Standalone local builds**，独立程序会生成指向线上站点的分享链接。默认只存构建产物；选择已有 `vX.Y.Z` 标签并填入同名 `draft_tag` 可生成 Release 草稿。发布前检查声明、校验值和签名。
4. `npm run models:scan` 只读扫描；追加 `-- --propose` 才修改目录。允许 Actions 创建 PR 后，可手动运行 **Propose new model reports** 或设 `SCAN_MODELS=true` 每周一运行。候选需审核发布日期、用途、许可、结构和量化来源。合并后重新部署会更新报告及徽章。
5. 公开构建后，用装有 Pillow 的 Python 和 Playwright 运行 `node scripts/demo.mjs` 可更新 README 动图。
