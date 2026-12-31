import { useState } from "react";
import { Help, useLocale } from "../ui";
import {
  formatContext,
  memoryCharts,
  type Estimate,
} from "../setup/performance";

const gb = (n: number) => Math.ceil(n * 10) / 10;
type Bars = ReturnType<typeof memoryCharts>["quant"];

function Plot({
  bars,
  capacity,
  title,
  current,
}: {
  bars: Bars;
  capacity: number;
  title: string;
  current: string;
}) {
  const { t } = useLocale();
  const [inspect, setInspect] = useState<string>();
  const selected =
    bars.find((b) => b.label === inspect) ??
    bars.find((b) => b.label === current) ??
    bars.filter((b) => b.state !== "over").at(-1) ??
    bars[0];
  const max = Math.ceil(Math.max(...bars.map((b) => b.gb)) * 1.05);
  const status: Record<string, string> = {
    fits: t("Fits", "充足"),
    tight: t("Tight", "紧张"),
    over: t("Over capacity", "超出容量"),
  };
  const detail = (b: Bars[number]) =>
    `${b.label} · ${gb(b.gb)} GB · ${status[b.state]}`;
  return (
    <>
      <div className="memoryPlot" role="group" aria-label={title}>
        {[0, 0.5, 1].map((f) => (
          <span
            key={f}
            aria-hidden="true"
            className="axisLine"
            style={{ bottom: `${f * 100}%` }}
          >
            <span>{max * f}</span>
          </span>
        ))}
        {capacity <= max && (
          <span
            className="limitLine"
            style={{ bottom: `${(capacity / max) * 100}%` }}
          />
        )}
        {bars.map((b) => (
          <button
            type="button"
            key={b.label}
            data-state={b.state}
            aria-pressed={selected === b}
            aria-label={detail(b)}
            onFocus={() => setInspect(b.label)}
            onClick={() => setInspect(b.label)}
            onMouseEnter={() => setInspect(b.label)}
          >
            <span
              className="column"
              style={{ height: `${(100 * b.gb) / max}%` }}
            />
            <span className="tick">{b.label}</span>
          </button>
        ))}
      </div>
      <div className="barDetail" aria-live="polite">
        {detail(selected)}
        {selected.variant && (
          <>
            {" "}
            ·{" "}
            <a
              href={`https://huggingface.co/${selected.variant.repo}/blob/main/${selected.variant.file}`}
              target="_blank"
              rel="noreferrer"
            >
              {selected.variant.format} ↗
            </a>
          </>
        )}
      </div>
      {selected.variant?.alternatives && (
        <details className="variants">
          <summary>
            {t(
              `Other ${selected.label} formats`,
              `${selected.label} 的其他格式`,
            )}
          </summary>
          {selected.variant.alternatives.join(" · ")}
        </details>
      )}
    </>
  );
}

export function MemoryCharts({ estimate: x }: { estimate: Estimate }) {
  const { t } = useLocale();
  const { quant, context } = memoryCharts(x);
  const capacity = x.usable + x.reserve;
  const quantTitle = t("Quantization", "量化精度");
  const contextTitle =
    x.users === 1
      ? t("Usable context", "可用上下文")
      : t("Context per user", "每人可用上下文");
  const q = `Q${x.quant}`;
  const limit = formatContext(x.context);
  return (
    <>
      <div className="memoryKey">
        <b>{t("Memory required", "所需内存")} · GB</b>
        <span>
          {t(
            `Capacity ${capacity} GB · includes ${x.reserve} GB reserve`,
            `容量 ${capacity} GB · 含 ${x.reserve} GB 预留`,
          )}
        </span>
        <span data-state="fits">{t("Fits", "充足")}</span>
        <span data-state="tight">{t("Under 10% free", "余量不足 10%")}</span>
        <span data-state="over">{t("Over capacity", "超出容量")}</span>
      </div>
      <div className={`gauge memoryGauge${x.green.quant ? " good" : ""}`}>
        <div>
          {quantTitle}{" "}
          <Help
            text={t(
              "One file set per bit depth, at 4K per user. Colors reflect memory only. Q2 and below may lose too much quality. Inspect a bar for its file.",
              "每档选一组文件，按每人 4K 计算。颜色仅表示容量。Q2 及以下损失较大。点选柱子查看对应文件。",
            )}
          />
        </div>
        <strong>{q}</strong>
        <small>
          {x.variant ? `${x.variant.format} · ` : t("Estimated · ", "估算 · ")}
          {t("4K per user", "每人 4K")}
        </small>
        <Plot
          key={x.model.repo + q}
          title={quantTitle}
          bars={quant}
          capacity={capacity}
          current={q}
        />
      </div>
      <div className={`gauge memoryGauge${x.green.context ? " good" : ""}`}>
        <div>
          {contextTitle}{" "}
          <Help
            text={t(
              "At the automatic quantization, each user gets a separate KV cache. The last bar is the model’s native limit. Select a bar for the total memory needed.",
              "按自动量化档位为每人分配独立 KV 缓存，最后一柱为原生上限。点选柱子查看所需总容量。",
            )}
          />
        </div>
        <strong>
          {limit} / {formatContext(x.model.context)}
        </strong>
        <small>
          {q} ·{" "}
          {t(
            `${Math.floor(x.share * 100)}% of native context`,
            `原生上下文的 ${Math.floor(x.share * 100)}%`,
          )}
        </small>
        <Plot
          key={x.model.repo + limit}
          title={contextTitle}
          bars={context}
          capacity={capacity}
          current={limit}
        />
      </div>
    </>
  );
}
