import { useState, useRef, useEffect, type FormEvent } from "react";
import { Field, Modal, useLocale } from "../ui";
import {
  day,
  shift,
  length,
  merge,
  type Batch,
  type Summary,
  type DateRange,
} from "./summary";
import type { Source } from "./import";
const providers = ["ChatGPT", "Claude", "API"] as const;
const links = {
  ChatGPT:
    "https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data",
  Claude:
    "https://support.claude.com/en/articles/9450526-export-your-claude-data",
};
export function recent(days: number) {
  const end = day(new Date());
  return { start: shift(end, 1 - days), end };
}
type Props = {
  batch: Batch;
  setBatch: (b: Batch) => void;
  summary: Summary;
  range: DateRange;
  setRange: (r: DateRange) => void;
};
export function UsagePanel({
  batch,
  setBatch,
  summary: s,
  range,
  setRange,
}: Props) {
  const { t, money, currency, symbol } = useLocale();
  const [modal, show] = useState<"manual" | "import" | "dates" | null>(null);
  const [source, choose] = useState<Source>("ChatGPT");
  const [timeZone, setZone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [error, fail] = useState("");
  const worker = useRef<Worker | null>(null);
  const [busy, wait] = useState(false);
  useEffect(() => () => worker.current?.terminate(), []);
  function close() {
    worker.current?.terminate();
    worker.current = null;
    wait(false);
    show(null);
    fail("");
  }
  function commit(next: Batch) {
    try {
      const result = merge(batch, next);
      const dates = [...next.rows, ...next.bills].map((x) => x.date).sort();
      const last = dates.at(-1)!;
      if (
        dates.length &&
        !dates.some((d) => d >= range.start && d <= range.end)
      ) {
        setRange({ start: shift(last, -29), end: last });
      }
      setBatch(result);
      close();
    } catch {
      fail(
        t(
          "Overlapping totals or conflicting IDs. Remove the previous source or use separate account names.",
          "用量或费用重叠，或记录 ID 冲突。请先移除旧来源，或为不同账号分别命名。",
        ),
      );
    }
  }
  function upload(file: File) {
    fail("");
    wait(true);
    const w = new Worker(new URL("./import.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    const finish = () => {
      w.terminate();
      worker.current = null;
      wait(false);
    };
    w.onmessage = ({ data }) => {
      finish();
      if (data.batch) commit(data.batch);
      else
        fail(
          data.error === "limit"
            ? t("96 MiB import limit exceeded.", "文件或解压内容超过 96 MiB。")
            : t(
                "Cannot read this export. Check the source, format, IDs and dates.",
                "无法读取，请检查来源、格式、记录 ID 和日期。",
              ),
        );
    };
    w.onerror = () => {
      finish();
      fail(
        t(
          "Parser unavailable. Retry with a smaller file.",
          "解析失败，请尝试较小文件。",
        ),
      );
    };
    w.postMessage({ file, source, currency, timeZone });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const str = (key: string) => String(form.get(key) ?? "").trim();
    if (modal === "dates") {
      const start = str("start"),
        end = str("end");
      if (
        start > end ||
        length(start, end) > 3660 ||
        start.length !== 10 ||
        end.length !== 10
      )
        return fail(t("Choose 1–3660 days.", "请选择 1 至 3660 天。"));
      setRange({ start, end });
      close();
      return;
    }
    const name = str("source");
    if (!name) return;
    const next: Batch = { rows: [], bills: [] };
    const record = { source: name, date: range.start, end: range.end };
    const covers = (d: { date: string; end?: string; source: string }) =>
      d.source === name &&
      d.date <= range.end &&
      (d.end ?? d.date) >= range.start;
    const conflict = () =>
      fail(
        t(
          "This source already has overlapping data. Remove it or choose another account.",
          "该来源已有重叠数据，请移除旧数据或填写其他账号名。",
        ),
      );
    if (["input", "output", "cached"].some((k) => str(k))) {
      const [input, output, cached] = ["input", "output", "cached"].map((k) =>
        Number(str(k)),
      );
      if (cached > input)
        return fail(
          t(
            "Cached tokens must be included in input.",
            "缓存不能大于输入总量。",
          ),
        );
      if (batch.rows.some(covers)) return conflict();
      next.rows.push({
        ...record,
        id: `manual:${range.start}`,
        kind: "manual",
        input,
        output,
        cached,
      });
    }
    for (const kind of ["api", "subscription"] as const) {
      if (!str(kind)) continue;
      if (batch.bills.some((b) => b.kind === kind && covers(b)))
        return conflict();
      next.bills.push({
        ...(kind === "api" ? record : { source: name, date: str("payment") }),
        id: `manual:${kind}:${range.start}`,
        kind,
        currency,
        cents: Math.round(+str(kind) * 100),
      });
    }
    if (!next.rows.length && !next.bills.length)
      return fail(t("Enter usage or a bill.", "请填写用量或费用。"));
    commit(next);
  }
  const counts = s.days.map((d) => d.tokens ?? 0);
  const max = Math.max(1, ...counts);
  const names = [
    ...new Set([...batch.rows, ...batch.bills].map((x) => x.source)),
  ];
  const short = (x: number) =>
    x >= 1e6 ? `${+(x / 1e6).toFixed(2)}M` : x.toLocaleString();
  const title =
    modal === "manual"
      ? t("Enter usage manually", "手动填写用量")
      : modal === "dates"
        ? t("Date range", "日期范围")
        : t("Import AI usage", "导入 AI 用量");
  return (
    <section className="usageGrid">
      <div className="usageLeft">
        <div className="row wrap">
          <h2>{t("Your AI usage", "AI 使用情况")}</h2>
          <div className="tabs">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                className={
                  range.end === recent(d).end && s.days.length === d
                    ? "active"
                    : ""
                }
                onClick={() => setRange(recent(d))}
              >
                {d}
                {t("D", "天")}
              </button>
            ))}
            <button onClick={() => show("dates")}>{t("Custom", "自选")}</button>
          </div>
        </div>
        <div className="metrics">
          <div>
            <small>{t("Total tokens", "Token 总量")}</small>
            <strong id="total" title={String(s.totalTokens)}>
              {short(s.totalTokens)}
            </strong>
          </div>
          <div>
            <small>{t("Period paid", "区间实付")}</small>
            <strong>{money(s.bills.length ? s.paid : null)}</strong>
          </div>
          <div>
            <small>{t("Est. per month", "预估月费")}</small>
            <strong id="cloud">{money(s.monthly)}</strong>
          </div>
        </div>
        <div
          className="plot"
          style={{ gap: s.days.length > 60 ? "1px" : "1%" }}
        >
          {s.days.map((d) => {
            const v = d.tokens ?? 0,
              a = (d.output / (v || 1)) * 100,
              b = 100 - (d.cached / (v || 1)) * 100;
            return (
              <div
                key={d.date}
                className="bar"
                title={`${d.date} · ${d.tokens === null ? t("Missing", "缺失") : `${d.input} + ${d.output} · ${t("cached", "缓存")} ${d.cached}`}`}
                style={{
                  height: v ? `${(100 * v) / max}%` : 3,
                  background:
                    d.tokens === null
                      ? "#d7dbd8"
                      : `linear-gradient(#264d42 ${a}%,#38a886 ${a}% ${b}%,#abe2cd ${b}%)`,
                }}
              />
            );
          })}
        </div>
        <div className="row axis">
          <span>{range.start}</span>
          <span>{range.end}</span>
        </div>
        <div className="key">
          {[
            t("Cached", "缓存"),
            t("Other input", "其他输入"),
            t("Output", "输出"),
            t("Missing", "缺失"),
          ].map((key, i) => (
            <span
              key={key}
              style={
                {
                  "--c": ["#abe2cd", "#38a886", "#264d42", "#d7dbd8"][i],
                } as React.CSSProperties
              }
            >
              {key} {[s.cached, s.input - s.cached, s.output].map(short)[i]}
            </span>
          ))}
        </div>
        {s.rows.some((r) => r.end && r.date !== r.end) && (
          <small>
            {t(
              "Period totals have no daily breakdown.",
              "区间汇总无逐日明细。",
            )}
          </small>
        )}
        {s.partial && (
          <p className="warn">
            {t(
              "Partially overlapping totals excluded. Select the entire period.",
              "部分重叠的区间汇总已排除，请选择完整区间。",
            )}
          </p>
        )}
        {names.map((name) => {
          const rows = s.rows.filter((r) => r.source === name);
          const dates = rows.map((r) => r.date).sort();
          const labels = [
            ...new Set(
              rows.map((x) =>
                x.kind === "estimated"
                  ? t("Estimated", "估算")
                  : x.kind === "reported"
                    ? t("Reported", "报告")
                    : t("Manual", "手填"),
              ),
            ),
          ];
          const bills = s.bills.filter((b) => b.source === name);
          return (
            <div className="sourceLine" key={name}>
              <div>
                <b>{name}</b> · {labels.join(" / ")}{" "}
                {rows.length
                  ? short(rows.reduce((sum, r) => sum + r.input + r.output, 0))
                  : ""}
                <small>
                  {rows.length
                    ? `${dates[0]} – ${rows
                        .map((r) => r.end ?? r.date)
                        .sort()
                        .at(
                          -1,
                        )} · ${s.coverageBySource.get(name)} ${t("observed days", "天用量记录")}`
                    : ""}{" "}
                  {rows.some((r) => r.calls !== undefined)
                    ? `${rows.reduce((a, r) => a + (r.calls ?? 0), 0)} ${t("reported calls", "次已记录调用")}`
                    : ""}{" "}
                  {bills.length
                    ? `${bills.length} ${t("bill entries", "条费用")}`
                    : t("No bill in range", "区间内无账单")}
                  {s.apiDays.has(name) &&
                    ` · ${s.apiDays.get(name)} ${t("API days", "天按量费用")}`}
                  {bills.some((b) => b.date < range.start) &&
                    t(
                      " · prior subscription still active",
                      " · 上期订阅仍有效",
                    )}
                </small>
              </div>
              <button
                aria-label={t("Remove ", "移除 ") + name}
                onClick={() =>
                  setBatch({
                    rows: batch.rows.filter((r) => r.source !== name),
                    bills: batch.bills.filter((b) => b.source !== name),
                  })
                }
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
      <div className="connect">
        <div className="providers">
          <b>ChatGPT</b>
          <b>✳ Claude</b>
          <b>API</b>
        </div>
        <small>
          {t("Files stay on your device.", "原始文件仅在本机处理。")}
        </small>
        <button id="link" onClick={() => show("import")}>
          {t("＋ Link AI accounts", "＋ 连接云端 AI 账号")}
        </button>
        <button id="edit" onClick={() => show("manual")}>
          {t("Enter usage manually", "手动填写用量")}
        </button>
      </div>
      {modal && (
        <Modal title={title} close={close}>
          {modal === "import" ? (
            <>
              <p>
                {t(
                  "Use an official export. No passwords or API keys.",
                  "使用官方导出文件，无需密码或 API 密钥。",
                )}
              </p>
              <div className="tabs">
                {providers.map((x) => (
                  <button
                    key={x}
                    disabled={busy}
                    className={source === x ? "active" : ""}
                    onClick={() => {
                      choose(x);
                      fail("");
                    }}
                  >
                    {x}
                  </button>
                ))}
              </div>
              {source !== "API" && (
                <label>
                  {t("Import time zone", "导入时区")}{" "}
                  <select
                    value={timeZone}
                    disabled={
                      busy || batch.rows.some((r) => r.kind === "estimated")
                    }
                    onChange={(e) => setZone(e.target.value)}
                  >
                    {[
                      ...new Set([
                        timeZone,
                        "UTC",
                        ...Intl.supportedValuesOf("timeZone"),
                      ]),
                    ].map((z) => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                </label>
              )}
              {source === "API" ? (
                <p>
                  {t(
                    "CSV or JSON array · one row per day. Input includes cached tokens. API and subscription amounts are in currency units.",
                    "CSV 或 JSON 数组，每日一行。输入包含缓存，费用以元或美元计。",
                  )}
                  <code>
                    id,source,date,input,cached,output,calls,api,subscription,currency
                  </code>
                  <code>1,API,2026-12-01,500,100,20,1,0.2,,USD</code>
                </p>
              ) : (
                <p>
                  <a target="_blank" rel="noreferrer" href={links[source]}>
                    {t("Official export instructions", "官方导出说明")} ↗
                  </a>
                  <br />
                  {t(
                    "Upload ZIP or conversations.json. Visible messages only, estimated with o200k_base. Enter the paid bill separately for the same source.",
                    "上传 ZIP 或 conversations.json。仅用 o200k_base 估算可见消息，实际账单请按相同来源另填。",
                  )}
                </p>
              )}
              <input
                aria-label={t("File", "文件")}
                disabled={busy}
                type="file"
                accept={source === "API" ? ".csv,.json" : ".zip,.json"}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) upload(file);
                  e.target.value = "";
                }}
              />
              {busy && (
                <p role="status">
                  {t(
                    "Parsing locally… Close to cancel.",
                    "本机解析中…关闭即可取消。",
                  )}
                </p>
              )}
            </>
          ) : (
            <form onSubmit={submit}>
              {modal === "dates" ? (
                <>
                  <label>
                    {t("Start", "开始")}
                    <input
                      type="date"
                      required
                      name="start"
                      defaultValue={range.start}
                    />
                  </label>
                  <label>
                    {t("End", "结束")}
                    <input
                      type="date"
                      required
                      name="end"
                      defaultValue={range.end}
                    />
                  </label>
                </>
              ) : (
                <>
                  <p>
                    {range.start} — {range.end}
                  </p>
                  <label>
                    {t("Source / account", "来源 / 账号")}
                    <input
                      name="source"
                      list="sources"
                      maxLength={64}
                      required
                      defaultValue={names.length === 1 ? names[0] : "API"}
                    />
                  </label>
                  <datalist id="sources">
                    {[...new Set([...providers, ...names])].map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </datalist>
                  <small>
                    {t(
                      "Leave tokens blank for imported chats. Input includes cached tokens.",
                      "已导入聊天时请留空 Token；输入总量包含缓存。",
                    )}
                  </small>
                  <div className="pair">
                    <Field
                      name="input"
                      label={t("Input tokens", "输入 Token")}
                    />
                    <Field
                      name="output"
                      label={t("Output tokens", "输出 Token")}
                    />
                    <Field
                      name="cached"
                      label={t("Cached input", "缓存输入")}
                    />
                    <Field
                      name="api"
                      unit={symbol}
                      decimal
                      label={t("Period API bill", "区间 API 实付")}
                    />
                  </div>
                  <Field
                    name="subscription"
                    decimal
                    label={t("Monthly subscription paid", "实际月订阅费")}
                    unit={symbol}
                  />
                  <label>
                    {t("Subscription payment date", "订阅付款日期")}
                    <input
                      type="date"
                      name="payment"
                      min={range.start}
                      max={range.end}
                      defaultValue={range.end}
                      required
                    />
                  </label>
                </>
              )}
              <button type="submit" className="primary">
                {t("Apply", "应用")}
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </section>
  );
}
