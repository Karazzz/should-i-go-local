# Hardware and model data

Use `src/data/graphics.json` for named board variants. Include manufacturer, source URL, rated watts, VRAM in GB, GB/s of bandwidth and the lowest verified precision with a dense peak and units. Distinguish sparse numbers, host lanes, and peer interconnects. Only set `link: "None"` with evidence. CPU records in `src/data/processors.json` require AVX2, cores and threads. See [CPU data](cpu-sources.md) for the generation script. Keep purchase price separate from ownership. Catalog prices start unknown.

Use the exact product name as the key in `src/data/photos.json` and `src/data/techpowerup.json`. Store a transparent WebP under `public/hardware/`, cite its original source and mark shared family views in `src/data/family-photos.json`. Add only verified direct TechPowerUp product URLs; missing entries use a clearly labeled search. For a module that exposes separate devices, set `devices` to the number of independently addressed GPUs and supply module totals once.

Use `src/data/models.json` for models. Provide the model repository, KV geometry, and approximate Q4 weight size in decimal GB. Verify against the config and a named quantization file. Set `release` to the date of public release (ISO year, month or day according to the source) and `year` to its numeric year. Record the evidence in the model sources. Include source links and dates with new prices. For benchmark reports include exact model, quantization, context, backend version, device count, splitting, prefill, decode and wall power. Do not include private prompts or usage logs.

Commit approved WebP files with their catalog entries and source records. Check redistribution rights for new images; exclude raw files and unrelated assets. For measurements follow the [benchmark review process](benchmarks.md); only the sanitized entry belongs in `benchmarks/community.json`. Run `npm test` and `npm run build:public` before proposing changes. Include cases just below and above memory limits.

## 简体中文

硬件规格请附厂商链接，区分显存版本、带宽、功耗和实际设备数量。已获准分发的 WebP 应随清单和来源记录一起提交。新增图片需单独确认分发权，排除原始素材和无关文件。模型需提供官方仓库、配置、量化文件大小及权重公开日期的出处。自动扫描草稿中缺少的 `release` 和 `year` 需手动核实补齐。贡献实测请遵循[审核流程](benchmarks.md)，仅向 `benchmarks/community.json` 追加脱敏记录。提交前运行 `npm test` 与 `npm run build:public`，覆盖容量边界。
