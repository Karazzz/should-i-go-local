import { useState } from "react";
import { Modal, useLocale } from "../ui";
import { models, type Part, type Rig } from "../setup/capacity";
import type { Estimate } from "../setup/performance";
import { badge, buildUrl, modelUrl, cardSvg } from "./share";
import "./share.css";

const repo = import.meta.env.VITE_REPO_URL;
export const github =
  repo && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(repo) ? repo : "";
const configured = import.meta.env.VITE_SITE_URL;
const site =
  configured && /^https:\/\/[\w.-]+(\/[\w.-]+)*\/?$/.test(configured)
    ? configured.replace(/\/?$/, "/")
    : location.href;
const local = /^(localhost|127\..+|\[::1\])$/.test(new URL(site).hostname);
const credit = github
  ? github.slice(8)
  : local
    ? "Can I Go Local?"
    : new URL(site).host + new URL(site).pathname;

async function download(svg: string, png: boolean) {
  let url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    if (png) {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      canvas.getContext("2d")!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      url = canvas.toDataURL("image/png");
    }
    const a = document.createElement("a");
    a.download = `local-ai-rig.${png ? "png" : "svg"}`;
    a.href = url;
    a.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export function Share({
  rig,
  result,
  close,
}: {
  rig: Rig;
  result: Estimate;
  close: () => void;
}) {
  const { t, zh } = useLocale();
  const parts = rig.filter((p): p is Part => !!p);
  const [fallback, setFallback] = useState("");
  const [status, notify] = useState("");
  const svg = cardSvg(parts, result, credit, zh);
  const model = modelUrl(site, result.model.repo);
  let link = "";
  try {
    if (parts.length) link = buildUrl(site, rig, result);
  } catch {
    /* Show a size/validation error below. */
  }
  async function copy(value: string) {
    setFallback("");
    try {
      await navigator.clipboard.writeText(value);
      notify(t("Copied", "已复制"));
    } catch {
      setFallback(value);
      notify(t("Select Copy in your browser.", "请使用浏览器复制选中内容。"));
    }
  }
  const save = (png: boolean) =>
    download(svg, png).catch(() =>
      notify(t("Download failed. Try SVG.", "下载失败，请尝试 SVG。")),
    );
  return (
    <Modal title={t("Share your build", "分享你的配置")} close={close}>
      <div className="shareStudio">
        <img
          alt={t("Hardware card preview", "硬件卡片预览")}
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
        />
        <div className="inline wrap">
          <button className="primary" onClick={() => save(true)}>
            {t("Save PNG", "保存 PNG")}
          </button>
          <button disabled={!link} onClick={() => copy(link)}>
            {t("Copy link", "复制链接")}
          </button>
          <button
            disabled={!link}
            onClick={() => copy(badge(link, rig, result))}
          >
            {t("README badge", "README 徽章")}
          </button>
          <span role="status">{status}</span>
        </div>
        {!link && (
          <small role="alert">
            {t(
              "Check hardware values or reduce slots (128 max).",
              "请检查配置参数或减少插槽（上限 128）。",
            )}
          </small>
        )}
        {local && (
          <small className="warn">
            {t(
              "Local links only work on this computer.",
              "本地链接仅在本机可用。",
            )}
          </small>
        )}
        {result && !models.some((m) => m.repo === result.model.repo) && (
          <small>
            {t(
              "Recipients must confirm a fresh import from Hugging Face.",
              "接收者需确认从 Hugging Face 重新导入模型。",
            )}
          </small>
        )}
        <small>
          {t(
            "Shares hardware, model and settings. Excludes custom names, prices and logs.",
            "仅分享硬件、模型和运行设置，不含自定义名称、价格或日志。",
          )}
        </small>
        <details>
          <summary>{t("More options", "更多选项")}</summary>
          <div className="inline wrap">
            <button onClick={() => save(false)}>
              {t("Save SVG", "保存 SVG")}
            </button>
            <button onClick={() => copy(model)}>
              {t("Model link", "模型链接")}
            </button>
            <button onClick={() => copy(badge(model))}>
              {t("Model badge", "模型徽章")}
            </button>
            <button
              disabled={!link}
              onClick={() =>
                copy(`[![My local AI rig](./local-ai-rig.png)](${link})`)
              }
            >
              {t("Card Markdown", "卡片 Markdown")}
            </button>
          </div>
          <small>
            {t(
              "Model links omit hardware. Build badges use Shields.io. Save the card PNG next to your README.",
              "模型链接不含硬件。配置徽章由 Shields.io 提供。使用卡片 Markdown 时，将 PNG 保存在 README 同目录。",
            )}
          </small>
        </details>
        {fallback && (
          <textarea
            aria-label={t("Copy manually", "手动复制")}
            autoFocus
            readOnly
            rows={3}
            value={fallback}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
    </Modal>
  );
}
