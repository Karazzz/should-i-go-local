import { useEffect, useState } from "react";
import { useLocale } from "../ui";
import type { Rig } from "../setup/capacity";
import { detectRig, readDetection, suggestions, type Detection } from "./match";

function renderer() {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name =
      gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return typeof name === "string" ? name : "";
  } catch {
    return "";
  }
}

export function Detect({ onApply }: { onApply: (rig: Rig) => void }) {
  const { t } = useLocale();
  const [local, setLocal] = useState<Detection | null>(null);
  const [gpu, setGpu] = useState<string | null>(null);
  useEffect(() => {
    const facts = readDetection(location.hash, location.hostname);
    if (!facts) return;
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
    setLocal(facts);
    const rig = detectRig(facts);
    if (rig.some(Boolean)) onApply(rig);
  }, [onApply]);

  const choices = gpu ? suggestions(gpu) : [];
  return (
    <div className="detect">
      <button
        type="button"
        onClick={() => setGpu(renderer())}
        title={t(
          "Local browser check · confirm VRAM yourself",
          "浏览器本地检测 · 需手动确认显存",
        )}
      >
        {t("Detect GPU", "检测显卡")}
      </button>
      {local && (
        <div role="status">
          <small>
            {t("Local scan", "本机检测")} · {local.cpu} · {local.ram} GB RAM
            {local.gpus
              .map((g) => ` · ${g.name} (${g.vram ?? "?"} GB)`)
              .join("")}
          </small>
          <small>
            {t(
              "Only GPUs matching both name and VRAM were added. Unlisted CPUs count RAM only; their power is excluded. Review before sharing.",
              "仅添加型号和显存均匹配的显卡。未收录的 CPU 只计内存，不计功耗。分享前请核对。",
            )}
          </small>
        </div>
      )}
      {gpu !== null && (
        <div role="status">
          <small style={{ overflowWrap: "anywhere" }}>{gpu}</small>
          <p>
            {choices.length
              ? t(
                  "Confirm the desktop card and VRAM to replace this build. For laptops, enter specs manually.",
                  "确认台式机显卡及显存后替换当前配置。笔记本请手动填写。",
                )
              : t(
                  "No exact desktop match. Choose your hardware manually or run the local CLI.",
                  "未精确匹配台式机显卡。请手动选择硬件或运行本地命令行工具。",
                )}
          </p>
          <div className="inline">
            {choices.map((p) => (
              <button
                type="button"
                key={p.name}
                onClick={() => {
                  onApply([null, null, { ...p }, null]);
                  setGpu(null);
                  setLocal(null);
                }}
              >
                {t("Use", "使用")} {p.name} · {p.vram} GB
              </button>
            ))}
            <button type="button" onClick={() => setGpu(null)}>
              {t("Cancel", "取消")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
