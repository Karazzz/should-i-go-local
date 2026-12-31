import { useState } from "react";
import { Modal, useLocale } from "../ui";
import type { Part } from "../setup/capacity";
import {
  gpuChoices,
  loopback,
  parseDetection,
  processor,
  type Detection,
} from "./match";

function renderer() {
  try {
    const gl = document
      .createElement("canvas")
      .getContext("webgl", { powerPreference: "high-performance" });
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name =
      gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return typeof name === "string" ? name : "";
  } catch {
    return "";
  }
}

async function localHardware() {
  if (!loopback(location.hostname)) return null;
  try {
    const response = await fetch("./api/detect", {
      headers: { "X-Local-Scan": "1" },
      mode: "same-origin",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (response.ok) return parseDetection(await response.text());
  } catch {
    // A static preview may have no system probe.
  }
  return null;
}

export function Detect({
  local,
  install,
  choose,
  parts,
}: {
  local: Detection | null;
  install: (part: Part) => void;
  choose: (kind: Part["type"]) => void;
  parts: Part[];
}) {
  const { t } = useLocale();
  const [scan, setScan] = useState(local);
  const [kind, show] = useState<Part["type"] | null>(null);
  const [matches, setMatches] = useState<Part[] | null>([]);
  async function detect(type: Part["type"]) {
    show(type);
    setMatches(null);
    const result = scan ?? (await localHardware());
    setScan(result);
    if (type === "GPU") setMatches(gpuChoices(result?.gpus ?? [], renderer));
    else {
      const cpu = result && processor(result);
      setMatches(cpu && cpu.brand !== "Custom" ? [cpu] : []);
    }
  }
  // Present one device at a time, accounting for repeated cards and CLI prefill.
  const remaining = [...(matches ?? [])];
  for (const p of parts) {
    if (p.type === "CPU" && !p.ram) continue;
    const index = remaining.findIndex(
      (item) => item.name === p.name && item.type === p.type,
    );
    if (index >= 0) remaining.splice(index, 1);
  }
  const match = remaining[0] ?? matches?.[0];
  const close = () => show(null);
  const busy = matches === null;
  return (
    <div className="detect">
      <button type="button" disabled={busy} onClick={() => detect("CPU")}>
        {t("Detect CPU", "检测 CPU")}
      </button>
      <button type="button" disabled={busy} onClick={() => detect("GPU")}>
        {t("Detect GPU", "检测显卡")}
      </button>
      {kind && (
        <Modal
          title={
            busy
              ? t("Detecting…", "检测中…")
              : match
                ? t(`Please confirm your ${kind}`, `请确认你的 ${kind}`)
                : t(`Couldn’t identify your ${kind}`, `未能识别你的 ${kind}`)
          }
          close={close}
        >
          <div role="status">
            {matches && (
              <button
                type="button"
                onClick={() => {
                  close();
                  if (!match) requestAnimationFrame(() => choose(kind));
                  else if (remaining.length) install(match);
                }}
              >
                {match?.name ?? t("Choose manually", "手动选择")}
              </button>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
