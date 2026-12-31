import { useMemo, useState } from "react";
import { brand, providers, publisher } from "./providers";
import { hardware, models, type Model } from "./setup/capacity";
import { estimate, formatContext } from "./setup/performance";
import { useLocale } from "./ui";
import "./reference.css";

const cards = hardware.filter((p) => p.type === "GPU");
const normalize = (value: string) => value.toLowerCase().replace(/[\s-]/g, "");

function CompatibleGPUs({ model }: { model: Model }) {
  const { t } = useLocale();
  const [query, search] = useState("");
  const rows = useMemo(
    () =>
      cards
        .map((gpu) => ({ gpu, x: estimate([gpu], model) }))
        .filter(({ x }) => x.context > 0)
        .sort(
          (a, b) => b.x.quant - a.x.quant || (b.x.rate ?? 0) - (a.x.rate ?? 0),
        ),
    [model],
  );
  const matches = rows.filter(({ gpu }) =>
    normalize(`${gpu.brand} ${gpu.name} ${gpu.vram} GB`).includes(
      normalize(query),
    ),
  );
  return (
    <div className="compatible">
      <div className="row wrap">
        <strong>
          {t(
            `${matches.length} GPUs with enough VRAM`,
            `${matches.length} 款显卡可容纳此模型`,
          )}
        </strong>
        <a
          href={`https://huggingface.co/${model.repo}`}
          target="_blank"
          rel="noreferrer"
        >
          {model.repo} ↗
        </a>
      </div>
      {rows.length > 0 && (
        <input
          type="search"
          aria-label={t("Filter GPUs", "筛选显卡")}
          placeholder={t(
            "Filter by GPU, brand or VRAM",
            "搜索显卡型号、品牌或显存",
          )}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {matches.length ? (
        <div className="gpuResults" tabIndex={0}>
          <table aria-label={model.name}>
            <thead>
              <tr>
                <th>{t("GPU", "显卡")}</th>
                <th>{t("VRAM", "显存")}</th>
                <th>{t("Quantization", "量化")}</th>
                <th>{t("Max context", "最大上下文")}</th>
                <th>{t("Est. tok/s · 4K", "预计 tok/s · 4K")}</th>
              </tr>
            </thead>
            <tbody>
              {matches.map(({ gpu, x }) => (
                <tr key={gpu.name}>
                  <td>{gpu.name}</td>
                  <td data-label={t("VRAM", "显存")}>{gpu.vram} GB</td>
                  <td>
                    <span>Q{x.quant}</span>
                  </td>
                  <td data-label={t("Context", "上下文")}>
                    {formatContext(x.context)}
                  </td>
                  <td data-label={t("Est. tok/s · 4K", "预计 tok/s · 4K")}>
                    {x.speed?.join("–") ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p role="status">
          {rows.length
            ? t("No matching GPUs", "没有匹配的显卡")
            : t(
                "No single GPU in the catalog has enough memory.",
                "硬件库中暂无显存足够的单卡。",
              )}
        </p>
      )}
    </div>
  );
}

export function QuickReference({
  repo,
  toggle,
}: {
  repo?: string;
  toggle: () => void;
}) {
  const { t, zh } = useLocale();
  const [query, search] = useState("");
  const [provider, filter] = useState("");
  const [expanded, expand] = useState(repo);
  const list = models
    .filter((m) => {
      const id = publisher(m.repo);
      return (
        (!provider || provider === id) &&
        normalize(`${m.name} ${m.repo} ${brand(id)}`).includes(normalize(query))
      );
    })
    .sort(
      (a, b) =>
        Number(b.repo === repo) - Number(a.repo === repo) ||
        (b.release ?? "").localeCompare(a.release ?? ""),
    );
  const home = repo ? "../../../" : "../";
  return (
    <div className="reference">
      <div className="row">
        <a className="quickLink" href={home + (zh ? "?lang=zh" : "")}>
          ← {t("Back to Should I Go Local?", "回到 Should I Go Local 主页")}
        </a>
        <button id="lang" onClick={toggle}>
          {zh ? "EN" : "简中"}
        </button>
      </div>
      <div className="refHeading">
        <h1>{t("Quick reference", "快捷查阅")}</h1>
        <span>
          {t(
            `${models.length} models · ${cards.length} GPUs`,
            `${models.length} 个模型 · ${cards.length} 款显卡`,
          )}
        </span>
      </div>
      <div className="refSearch">
        <svg
          aria-hidden="true"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
        <input
          type="search"
          aria-label={t("Search models", "搜索模型")}
          placeholder={t("Search models or providers", "搜索模型或厂商")}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div
        id="providers"
        role="group"
        aria-label={t("Model provider", "模型厂商")}
      >
        {["", ...providers].map((id) => (
          <button
            key={id}
            aria-pressed={provider === id}
            onClick={() => filter(id === provider ? "" : id)}
          >
            {id ? brand(id) : t("All", "全部")}
          </button>
        ))}
      </div>
      <div className="refList">
        <div className="refRow refLabels">
          <span>
            {t("Model", "模型")} ({list.length})
          </span>
          <span>{t("Provider", "厂商")}</span>
          <span>{t("Released", "发布日期")}</span>
          <span>{t("Q4 size", "Q4 大小")}</span>
        </div>
        {list.map((m) => {
          const open = expanded === m.repo;
          return (
            <div className="refEntry" key={m.repo}>
              <button
                className="refRow"
                aria-expanded={open}
                onClick={() => expand(open ? undefined : m.repo)}
              >
                <b>{m.name}</b>
                <span>{brand(publisher(m.repo))}</span>
                <span>{m.release ?? "—"}</span>
                <span>{Math.ceil(m.weights * 100) / 100} GB</span>
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m4 7 6 6 6-6" />
                </svg>
              </button>
              {open && <CompatibleGPUs model={m} />}
            </div>
          );
        })}
        {!list.length && (
          <p role="status">
            {t(
              "No matching models. Try a different name or provider.",
              "没有匹配的模型，试试其他名称或厂商。",
            )}
          </p>
        )}
      </div>
    </div>
  );
}
