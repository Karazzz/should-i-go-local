import { useState, useEffect } from "react";
import { Language, locale, Step, useLocale, Help } from "./ui";
import { Builder } from "./setup/Builder";
import {
  models,
  upfront,
  type Rig,
  type Part,
  type Model,
} from "./setup/capacity";
import {
  estimate,
  monthlyPower,
  ratedLoad,
  type Estimate,
  type Users,
  type Deployment,
} from "./setup/performance";
import { Report } from "./verdict/Report";
import { Share, github } from "./share/ShareStudio";
import { readBuild, validRepo } from "./share/share";
import { Bench } from "./bench/Bench";
import { Hub, Launch } from "./hub/Hub";
import { Detect } from "./detect/Detect";
import { Advice } from "./advice/Advice";
import type { HubModel } from "./hub/import";
import "./style.css";
import "./app.css";

const brands: Record<string, string> = {
  "meta-llama": "Meta",
  google: "Google",
  "deepseek-ai": "DeepSeek",
  "zai-org": "Z.ai",
  mistralai: "Mistral AI",
  openai: "OpenAI",
  microsoft: "Microsoft",
  MiniMaxAI: "MiniMax",
  moonshotai: "Moonshot AI",
  XiaomiMiMo: "Xiaomi MiMo",
  tencent: "Tencent",
  baidu: "Baidu",
  "01-ai": "01.AI",
  internlm: "InternLM",
};
const publisher = (repo: string) => repo.split("/")[0];
const brand = (id: string) => brands[id] ?? id;
const providers = [...new Set(models.map((m) => publisher(m.repo)))].sort(
  (a, b) => brand(a).localeCompare(brand(b), "en"),
);
const sortFields: Record<
  string,
  {
    label: [string, string];
    descending?: boolean;
    compare: (a: Estimate, b: Estimate) => number;
  }
> = {
  release: {
    label: ["Release date", "发布日期"],
    descending: true,
    compare: (a, b) =>
      (a.model.release ?? "").localeCompare(b.model.release ?? ""),
  },
  size: {
    label: ["Model size (Q4)", "模型大小（Q4）"],
    compare: (a, b) => a.model.weights - b.model.weights,
  },
  memory: {
    label: ["Memory needed", "所需内存"],
    compare: (a, b) => a.required - b.required,
  },
  context: {
    label: ["Context length", "上下文长度"],
    descending: true,
    compare: (a, b) => a.model.context - b.model.context,
  },
};

export function App() {
  const [zh, switchLanguage] = useState(false),
    [version, reset] = useState(0);
  const lang = locale(zh),
    { t } = lang;
  const title = t("Should I Go Local?", "我该在本地跑 AI 吗？");
  useEffect(() => {
    const restore = () => reset((v) => v + 1);
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, []);
  useEffect(() => {
    document.title = title;
    document.documentElement.lang = zh ? "zh-CN" : "en";
  }, [zh, title]);
  return (
    <Language.Provider value={lang}>
      <main>
        <Calculator
          key={version}
          title={title}
          toggle={() => switchLanguage(!zh)}
          reset={() => {
            history.replaceState(null, "", location.pathname);
            reset((v) => v + 1);
          }}
        />
      </main>
    </Language.Provider>
  );
}

function Calculator({
  title,
  toggle,
  reset,
}: {
  title: string;
  toggle: () => void;
  reset: () => void;
}) {
  const { t, zh, currency, symbol, money } = useLocale();
  const [start] = useState(() => {
    const shared = readBuild(location.href);
    const id = shared?.repo ?? new URL(location.href).searchParams.get("model");
    const repo = validRepo(id) ? id : "";
    const model = models.find(
      (m) => m.repo.toLowerCase() === repo.toLowerCase(),
    );
    return {
      shared,
      model,
      repo,
      error:
        (!shared && location.hash.startsWith("#build=")) || !!(id && !repo),
    };
  });
  const [forked, fork] = useState(false);
  const [sharing, share] = useState(false);
  const [rig, setRig] = useState<Rig>(
    () => start.shared?.rig ?? Array(4).fill(null),
  );
  const [users, setUsers] = useState<Users>(start.shared?.users ?? 1);
  const [mode, setMode] = useState<Deployment | undefined>(
    start.shared?.deployment,
  );
  const [extra, setExtra] = useState<Model[]>([]);
  const catalog = [...extra, ...models];
  const [filters, setFilters] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState("release");
  const [descending, setDescending] = useState(true);
  const reverseLabel = descending
    ? t("Sort ascending", "切换为升序")
    : t("Sort descending", "切换为降序");
  const [daily, setDaily] = useState("2");
  const [selected, choose] = useState<string | null>(start.model?.name ?? null);
  const [rates, editRate] = useState({ USD: "", CNY: "" });
  const [open, show] = useState(!!(start.shared && start.model));
  const parts = rig.filter((p): p is Part => !!p);
  const choices = catalog
    .filter((m) => !filters.length || filters.includes(publisher(m.repo)))
    .map((m) => estimate(parts, m))
    .sort((a, b) => {
      const order = sortFields[sortBy].compare(a, b);
      return (descending ? -order : order) || sortFields.release.compare(b, a);
    });
  const pick = choices.find((c) => c.model.name === selected);
  const result =
    pick && parts.length
      ? estimate(parts, pick.model, {
          deployment: mode && pick.available[mode] ? mode : pick.deployment,
          users,
        })
      : pick;
  useEffect(() => {
    if (mode && pick && !pick.available[mode]) setMode(undefined);
  }, [mode, pick]);
  function selectModel(m: Model, x: Estimate) {
    setFilters([]);
    choose(m.name);
    setMode(x.deployment);
    setUsers(x.users);
    show(false);
    requestAnimationFrame(() =>
      document.getElementById("reveal")?.scrollIntoView({ block: "center" }),
    );
  }
  function apply(next: Rig) {
    setRig(next);
    setMode(undefined);
    setUsers(1);
    show(false);
  }
  function clearSelection() {
    choose(null);
    setMode(undefined);
    setUsers(1);
    show(false);
  }
  function toggleProvider(id: string) {
    const next = !id
      ? []
      : filters.includes(id)
        ? filters.filter((v) => v !== id)
        : [...filters, id];
    if (pick && next.length && !next.includes(publisher(pick.model.repo)))
      clearSelection();
    setFilters(next);
  }
  const rate = rates[currency];
  const hardware = upfront(parts, currency);
  const labels = {
    unknown: t("Choose hardware", "请选择硬件"),
    single: t("Single GPU", "单卡可容纳"),
    split: t("Requires splitting", "需跨卡切分"),
    insufficient: t("Not enough memory", "容量不足"),
    offload: t("Uses RAM", "需内存卸载"),
    cpu: t("CPU only", "纯 CPU"),
  };
  const settings = (
    <div className="fields">
      <label>
        {t("Electricity / kWh", "每度电价")}
        <div className="field">
          <span>{symbol}</span>
          <input
            id="rate"
            type="number"
            min="0"
            max="1000"
            step="any"
            placeholder="0"
            value={rate}
            onChange={(e) => {
              const v = e.target.value;
              if (+v >= 0 && +v <= 1000) editRate({ ...rates, [currency]: v });
            }}
          />
        </div>
      </label>
      <label className="daily">
        {t("Run time / day", "每天运行时长")}
        <div className="field">
          <input
            type="number"
            id="daily"
            min="0"
            max="24"
            step=".5"
            value={daily}
            onChange={(e) => {
              const v = e.target.value;
              if (+v >= 0 && +v <= 24) setDaily(v);
            }}
          />
          <span>h</span>
        </div>
      </label>
      <div className="costs">
        <div>
          <small>
            {t("Electricity / mo", "预计每月电费")}{" "}
            <Help
              text={t(
                "Selected parts at 70% of rated power × hours per day × 30 days. Idle draw and other components are excluded.",
                "所选硬件按标称功耗的 70% × 每日使用时长 × 30 天估算。不含待机和其他部件。",
              )}
            />
          </small>
          <strong id="electricity">
            {money(
              daily === "" ? null : monthlyPower(parts, rate, +daily * 30),
            )}
          </strong>
        </div>
        <div>
          <small>{t("Estimated load", "预计负载功耗")}</small>
          <strong>{ratedLoad(parts)} W</strong>
        </div>
        <div>
          <small>{t("New purchases", "新增硬件总价")}</small>
          <strong>{money(hardware)}</strong>
          {hardware === null && (
            <small className="warn">
              {t("Set missing prices below.", "请在下方补充价格。")}
            </small>
          )}
        </div>
      </div>
    </div>
  );
  function reveal() {
    show(true);
    requestAnimationFrame(() => {
      const panel = document.getElementById("performance");
      if (
        panel?.contains(document.activeElement) &&
        panel !== document.activeElement
      )
        return;
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView({ block: "start" });
    });
  }
  return (
    <>
      <div className="intro row">
        <div>
          <h1>{title}</h1>
          <p>
            {t(
              "Pick your hardware and a model to see how good it could run",
              "选择你的硬件和模型，看看能跑咋样",
            )}
          </p>
        </div>
        <div className="inline">
          <button id="lang" onClick={toggle}>
            {zh ? "EN" : "简中"}
          </button>
          <button id="reset" onClick={reset}>
            {t("Reset", "重置")}
          </button>
          <button
            className="primary"
            id="shareBuild"
            disabled={!open || !result}
            onClick={() => share(true)}
          >
            {t("Share build", "分享配置")} <span aria-hidden="true">↗</span>
          </button>
        </div>
      </div>
      <div className="grid">
        {start.error && (
          <div className="sharedNotice" id="linkError" role="alert">
            {t(
              "Could not read this link. Start a new build below.",
              "无法读取链接。可以在下方重新配置。",
            )}
          </div>
        )}
        {!forked && (start.shared || start.repo) && (
          <div className="sharedNotice">
            <strong>
              {start.shared
                ? t("Shared build", "分享的配置")
                : t("Try this model", "测试此模型")}{" "}
              ·{" "}
              {start.model?.name || start.repo || t("Hardware only", "仅硬件")}
            </strong>
            {start.shared ? (
              <button
                onClick={() => {
                  history.replaceState(null, "", location.pathname);
                  fork(true);
                }}
              >
                {t("Fork this build", "复制为我的配置")}
              </button>
            ) : (
              <span>
                {t(
                  "Add your hardware to check compatibility.",
                  "添加硬件查看兼容性。",
                )}
              </span>
            )}
          </div>
        )}
        {sharing && result && (
          <Share rig={rig} result={result} close={() => share(false)} />
        )}
        <Builder
          {...{ rig, settings }}
          tools={
            <div className="rigTools">
              <Detect onApply={apply} />
              {import.meta.env.PROD &&
                !document.documentElement.hasAttribute("data-bundled") && (
                  <a href="./reports/">{t("GPU reports", "显卡报告")} ↗</a>
                )}
              {github && (
                <a
                  className="repoLink"
                  href={github}
                  target="_blank"
                  rel="noreferrer"
                >
                  ☆ GitHub
                </a>
              )}
            </div>
          }
          setRig={(next) => {
            setRig(next);
            const installed = next.filter((p): p is Part => !!p);
            // Deep links and imports can target a model before a rig exists.
            // Keep that target while the reader adds cards one at a time.
            if (
              !installed.length ||
              (pick && estimate(installed, pick.model).fit === "insufficient")
            ) {
              if (
                pick &&
                (pick.model === start.model || extra.includes(pick.model))
              )
                show(false);
              else clearSelection();
            }
          }}
        />
        <section id="models">
          <div className="row modelHead">
            <Step
              number="02"
              title={t("Local model you want to run", "你想运行的本地模型")}
            />
          </div>
          <Advice
            catalog={catalog}
            parts={parts}
            target={pick?.model}
            onPick={selectModel}
            onApply={(next, m, x) => {
              setRig(next);
              selectModel(m, x);
            }}
          />
          <div
            id="providers"
            role="group"
            aria-label={t("Providers, select one or more", "供应商，可多选")}
          >
            <button
              aria-pressed={!filters.length}
              onClick={() => toggleProvider("")}
            >
              {t("All", "全部")}
            </button>
            {[
              ...new Set([
                ...providers,
                ...extra.map((m) => publisher(m.repo)),
              ]),
            ].map((id) => (
              <button
                key={id}
                aria-pressed={filters.includes(id)}
                onClick={() => toggleProvider(id)}
              >
                {brand(id)}
              </button>
            ))}
          </div>
          <div className="modelSort">
            <small>
              {t(`${choices.length} models`, `${choices.length} 个模型`)}
            </small>
            <label htmlFor="sortBy">{t("Sort by", "排序方式")}</label>
            <select
              id="sortBy"
              value={sortBy}
              onChange={(e) => {
                const field = e.target.value;
                setSortBy(field);
                setDescending(sortFields[field].descending ?? false);
              }}
            >
              {Object.entries(sortFields).map(([key, field]) => (
                <option key={key} value={key}>
                  {t(...field.label)}
                </option>
              ))}
            </select>
            <button
              aria-label={reverseLabel}
              title={reverseLabel}
              onClick={() => setDescending(!descending)}
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 20 20"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              >
                <path
                  d={
                    descending
                      ? "M5 3v14m-3-3 3 3 3-3M10 4h8m-8 5h6m-6 5h3"
                      : "M5 17V3M2 6l3-3 3 3m2-1h3m-3 5h6m-6 5h8"
                  }
                />
              </svg>
            </button>
          </div>
          <div
            id="modelGrid"
            key={`${filters.join(",")}:${sortBy}:${descending}`}
          >
            {choices.map((c) => (
              <button
                key={c.model.name}
                disabled={c.fit === "unknown" || c.fit === "insufficient"}
                aria-pressed={pick === c}
                onClick={() => choose(c.model.name)}
              >
                <span>
                  {c.model.name}
                  <small>
                    {brand(publisher(c.model.repo))} ·{" "}
                    {Math.round(c.model.context / 1024)}K{" "}
                    {c.model.active ? "· MoE" : ""}
                  </small>
                  <small
                    className={
                      ["split", "offload"].includes(c.fit) ? "warning" : ""
                    }
                  >
                    Q{c.quant} / 4K ≈ {c.required} GB · {labels[c.fit]}
                  </small>
                  <small>
                    {c.model.release ? (
                      <>
                        {t("Release", "发布日期")} ·{" "}
                        <time dateTime={c.model.release}>
                          {c.model.release}
                        </time>
                      </>
                    ) : (
                      t("Release unverified", "发布日期待核验")
                    )}
                    {" · "}
                    {(c.model as Partial<HubModel>).q4Source === "estimate"
                      ? t("Est. Q4: ", "Q4 估算：")
                      : t("Q4 file: ", "Q4 文件：")}
                    {Number(c.model.weights.toFixed(3))} GB
                  </small>
                </span>
              </button>
            ))}
          </div>
          <Hub
            initial={start.model ? "" : start.repo}
            onModel={(m) => {
              const known = models.find(
                (c) => c.repo.toLowerCase() === m.repo.toLowerCase(),
              );
              const target = known ?? { ...m, name: m.repo };
              if (!known)
                setExtra((list) => [
                  target,
                  ...list.filter((o) => o.repo !== m.repo),
                ]);
              setFilters([]);
              choose(target.name);
              show(!!(start.shared && m.repo === start.repo && parts.length));
              requestAnimationFrame(() =>
                document
                  .querySelector("#modelGrid [aria-pressed=true]")
                  ?.scrollIntoView({ block: "center" }),
              );
            }}
          />
          {pick && extra.includes(pick.model) && (
            <small className="importInfo" role="status">
              {pick.model.repo} ·{" "}
              {(pick.model as HubModel).ggufFile ??
                t("Estimated Q4", "Q4 估算")}{" "}
              · {Number(pick.model.weights.toFixed(3))} GB · {pick.model.layers}{" "}
              {t("layers", "层")} · {t("Config", "配置")}:{" "}
              {(pick.model as HubModel).configRepo}
            </small>
          )}
        </section>
        <button
          id="reveal"
          disabled={!parts.length || !pick || pick.fit === "insufficient"}
          aria-expanded={open}
          onClick={reveal}
        >
          <svg
            className="waves"
            aria-hidden="true"
            viewBox="0 0 1120 112"
            preserveAspectRatio="none"
          >
            <g id="curves" fill="none" stroke="#bcffe3" strokeWidth=".85">
              {Array.from({ length: 25 }, (_, j) => (
                <path
                  key={j}
                  opacity={0.16 + j * 0.019}
                  d={`M-18 ${j * 5 - 15} C95 ${170 - j * 3} 179 ${-55 + j * 8} ${350 + j * 2} 146`}
                />
              ))}
            </g>
            <use href="#curves" transform="translate(1120 112) rotate(180)" />
          </svg>
          {t("Should I Go Local?", "我该在本地跑 AI 吗？")}
          <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 3v17M4 12l8 8 8-8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {open && result && (
          <Report
            parts={parts}
            result={result}
            setChoice={setMode}
            setUsers={setUsers}
            share={() => share(true)}
          >
            <Launch estimate={result} parts={parts} />
            <Bench estimate={result} parts={parts} />
          </Report>
        )}
      </div>
    </>
  );
}
