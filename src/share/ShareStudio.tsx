import { useRef, useState } from "react";
import { Modal, useLocale } from "../ui";
import type { Part, Rig } from "../setup/capacity";
import type { Estimate } from "../setup/performance";
import { cardHtml, cardSvg } from "./share";
import "./share.css";

const repo = import.meta.env.VITE_REPO_URL;
export const github =
  repo && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(repo) ? repo : "";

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
  const preview = useRef<HTMLImageElement>(null);
  const svg = cardSvg(parts, result, zh);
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
  async function save() {
    try {
      const img = preview.current!;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext("2d")!.drawImage(img, 0, 0);
      const a = document.createElement("a");
      a.download = "local-ai-rig.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
      notify("");
    } catch {
      notify(t("Could not save PNG. Please retry.", "无法保存 PNG，请重试。"));
    }
  }
  return (
    <Modal title={t("Share your build", "分享你的配置")} close={close}>
      <div className="shareStudio">
        <img
          ref={preview}
          alt={t("Hardware card preview", "硬件卡片预览")}
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
        />
        <div className="inline wrap">
          <button className="primary" onClick={save}>
            {t("Save PNG", "保存 PNG")}
          </button>
          <button onClick={() => copy(cardHtml(parts, result, zh))}>
            {t("Copy HTML", "复制 HTML")}
          </button>
        </div>
        {status && <span role="status">{status}</span>}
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
