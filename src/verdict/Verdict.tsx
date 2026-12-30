import { useLocale } from "../ui";
import { Rack } from "../Art";
import type { evaluate } from "./evaluate";
import { horizons } from "./cost";
import type { CSSProperties, ReactNode } from "react";
type VerdictProps = {
  result: ReturnType<typeof evaluate>;
  ratio: number;
  change: (n: number) => void;
  model: string;
  warning: string;
  missing: string;
  target: number;
  children: ReactNode;
};
export function Verdict({
  result: r,
  ratio,
  change,
  model,
  warning,
  missing,
  target,
  children,
}: VerdictProps) {
  const { money, t } = useLocale();
  const set = (x: number) => change(Math.min(100, Math.max(0, x)));
  const data = missing || r.label === null ? null : r;
  const scenarios = ["cloud", "local", "hybrid"] as const;
  const colors = ["#adbfba", "#eabf83", "#9afabe"];
  const names = [
    t("Cloud", "云端"),
    t("All local", "全本地"),
    t("Selected", "当前方案"),
  ];
  const max = data
    ? Math.max(1, ...scenarios.map((s) => data[s].totals[36]))
    : 1;
  const pay = data?.hybrid.paybackMonths;
  const y = (v: number) => 130 - (110 * v) / max;
  const label =
    r.label === "local"
      ? t("Local savings", "本地费用对比")
      : r.label === "hybrid"
        ? t("Hybrid savings", "混合费用对比")
        : t("Cloud comparison", "云端费用对比");
  return (
    <aside id="verdict" tabIndex={-1} aria-labelledby="result">
      <div className="migration">
        <div>
          <div className="eyebrow">{t("COST COMPARISON", "费用对比")}</div>
          <div className="splitValues">
            <label htmlFor="ratio">
              <b>{t("Local", "本地")}</b> <output>{ratio}%</output>
            </label>
            <span>
              {t("Cloud", "云端")} {100 - ratio}%
            </span>
          </div>
          <small>{model}</small>
        </div>
        <div>
          <div className="sliderLine">
            <button
              disabled={!ratio}
              aria-label="-1%"
              onClick={() => set(ratio - 1)}
            >
              −
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={ratio}
              id="ratio"
              style={{ "--progress": `${ratio}%` } as CSSProperties}
              onChange={(e) => set(+e.target.value)}
              aria-valuetext={`${ratio}% ${t("local", "本地")}`}
            />
            <button
              disabled={ratio === 100}
              onClick={() => set(ratio + 1)}
              aria-label="+1%"
            >
              +
            </button>
          </div>
          <div className="quick" id="presets">
            {[0, 25, 50, 75, 80, 100].map((n) => (
              <button key={n} aria-pressed={ratio === n} onClick={() => set(n)}>
                {n}%
              </button>
            ))}
          </div>
        </div>
      </div>
      <Rack />
      <div className="headline" aria-live="polite">
        <h3 id="result">
          {missing || !data ? t("More data", "需补充数据") : label}
        </h3>
        <p>
          {missing ||
            (!data
              ? t("Supply energy assumptions.", "请补充耗电假设。")
              : data.hybrid.saving <= 0
                ? t("No monthly savings.", "当前方案没有月度节省。")
                : t(
                    `Payback target: ${target} months.`,
                    `回本目标：${target} 个月。`,
                  ))}
        </p>
        <div className="metrics">
          <div>
            <small>{t("Monthly savings", "每月节省")}</small>
            <strong id="saving">
              {money(missing ? null : data?.hybrid.saving)}
            </strong>
          </div>
          <div>
            <small>{t("Break-even", "回本时间")}</small>
            <strong id="payback">
              {missing || !data
                ? "—"
                : pay == null
                  ? t("Never", "无回本点")
                  : pay === 0
                    ? t("Immediate", "即时回本")
                    : `${Math.ceil(pay * 10) / 10} ${t("mo", "个月")}`}
            </strong>
          </div>
        </div>
      </div>
      <div>
        <b>{t("Cumulative cost", "累计成本")}</b>
        <div className="key">
          {names.map((name, i) => (
            <span key={name} style={{ "--c": colors[i] } as CSSProperties}>
              {name}
            </span>
          ))}
        </div>
        {data && !missing && (
          <>
            <svg className="graph" viewBox="0 0 350 160" aria-hidden="true">
              {[0, 12, 24, 36].map((month) => (
                <g key={month}>
                  <path d={`M${10 + 9 * month} 10v120`} stroke="#ffffff24" />
                  <text
                    fill="#bbd1c9"
                    x={10 + 9 * month}
                    y="149"
                    fontSize="11"
                    textAnchor="middle"
                  >
                    {month}
                  </text>
                </g>
              ))}
              {scenarios.map((s, i) => (
                <path
                  key={s}
                  d={`M10 ${y(data[s].upfront)}L334 ${y(data[s].totals[36])}`}
                  stroke={colors[i]}
                  strokeWidth={i === 2 ? 3 : 2}
                  strokeDasharray={
                    i === 2 ? undefined : i === 0 ? "6 4" : "2 4"
                  }
                />
              ))}
              {pay != null && pay <= 36 && (
                <circle
                  cx={10 + 9 * pay}
                  cy={y(data.cloud.monthly * pay)}
                  r="5"
                  fill="#9afabe"
                />
              )}
            </svg>
            <table>
              <thead>
                <tr>
                  <th>{t("Mo", "月")}</th>
                  {names.map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {horizons.map((h) => (
                  <tr key={h}>
                    <th>{h}</th>
                    {scenarios.map((k) => (
                      <td key={k}>{money(data[k].totals[h])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
      <div>
        <div className="row">
          <small>{t("Electricity / mo", "每月电费")}</small>
          <b>{money(data?.running)}</b>
        </div>
        <div className="row">
          <small>{t("Remaining cloud bill", "保留云端月费")}</small>
          <b>{money(data?.retained)}</b>
        </div>
        <div className="row rule">
          <b>{t("New monthly cost", "每月新成本")}</b>
          <b>{money(data?.hybrid.monthly)}</b>
        </div>
        <div className="notice">
          {t(
            "All local assumes all cloud charges end. Model quality is unverified.",
            "全本地对比假设所有云端费用停止。模型质量未经验证。",
          )}
        </div>
      </div>
      <div id="caveat">
        {warning}
        {children}
      </div>
    </aside>
  );
}
