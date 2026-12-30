import { useState } from "react";
import { hardware, type Model, type Part, type Rig } from "../setup/capacity";
import { userCounts, type Users, type Estimate } from "../setup/performance";
import { useLocale } from "../ui";
import { gpuPool, planGpus } from "./plan";
import { rankModels, type Priority } from "./rank";
import "./advice.css";

type Props = {
  parts: Part[];
  catalog: Model[];
  target?: Model;
  onPick: (m: Model, result: Estimate) => void;
  onApply: (rig: Rig, m: Model, result: Estimate) => void;
};

function Metrics({ x }: { x: Estimate }) {
  const { t } = useLocale();
  const mode = {
    single: t("Single GPU", "单卡"),
    split: t("GPU split", "跨卡切分"),
    cpu: "CPU",
    offload: t("RAM offload", "内存卸载"),
    expert: t("Expert offload", "专家卸载"),
  };
  return (
    <small>
      {mode[x.deployment]} · Q{x.quant} · {Math.floor(x.context / 1024)}K ·{" "}
      {x.speed?.join("–")} tok/s
      {x.conditional && t(" · Verify locally", " · 需实测")}
    </small>
  );
}

export function Advice({ parts, catalog, target, onPick, onApply }: Props) {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [planning, setPlanning] = useState<boolean>();
  const reverse = planning ?? !parts.length;
  const [priority, setPriority] = useState<Priority>("balanced");
  const [choice, setChoice] = useState<{ from?: string; repo: string }>();
  const [servers, setServers] = useState(false);
  const [users, setUsers] = useState<Users>(1);
  const [minRate, setRate] = useState(5);
  const [minQuant, setQuant] = useState<3 | 4>(4);
  const [minContext, setContext] = useState(4096);
  const limits = { users, minRate, minQuant, minContext };
  const targets = target
    ? [target, ...catalog.filter((m) => m.repo !== target.repo)]
    : catalog;
  const model =
    targets.find(
      (m) => choice?.from === target?.repo && m.repo === choice?.repo,
    ) ?? targets[0];
  const picks =
    open && !reverse
      ? rankModels(parts, catalog, priority, limits).slice(0, 3)
      : [];
  const plans =
    open && reverse && model
      ? planGpus(parts, model, gpuPool(hardware, servers), limits)
      : [];
  const reasons = {
    minimal: t("Fewest changes", "最少改动"),
    power: t("Lowest watts", "最低功耗"),
    speed: t("Fastest", "速度最快"),
  };
  const priorities: Record<Priority, string> = {
    balanced: t("Balanced", "综合推荐"),
    coding: t("Coding · Code / Coder", "编程 · Code / Coder"),
    chinese: t("Chinese · Qwen3", "中文 · 通义千问 3"),
    speed: t("Fastest replies", "回复最快"),
    context: t("Longest usable context", "可用上下文最长"),
    size: t("Largest Q4 file", "Q4 文件最大"),
    sessions: t("Most concurrent sessions", "最多并发会话"),
  };
  const empty =
    !reverse && !parts.length
      ? t(
          "Add hardware or plan GPUs for a model.",
          "请先添加硬件，或为目标模型规划显卡。",
        )
      : t(
          "No estimate meets these limits. Try fewer users, a shorter context or a lower speed.",
          "未找到满足条件的估算结果。可减少并发用户、缩短上下文或降低速度要求。",
        );

  return (
    <details className="advice" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t("Model picks & GPU planner", "模型推荐与显卡规划")}</summary>
      <div className="advice-body">
        <div className="advice-modes">
          <button
            type="button"
            aria-pressed={!reverse}
            onClick={() => setPlanning(false)}
          >
            {t("Find models", "推荐模型")}
          </button>
          <button
            type="button"
            aria-pressed={reverse}
            onClick={() => setPlanning(true)}
          >
            {t("Plan GPUs", "规划显卡")}
          </button>
        </div>
        <div className="advice-fields">
          {reverse ? (
            <label>
              {t("Target model", "目标模型")}
              <select
                value={model?.repo ?? ""}
                onChange={(e) =>
                  setChoice({ from: target?.repo, repo: e.target.value })
                }
              >
                {targets.map((m) => (
                  <option key={m.repo} value={m.repo}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              {t("Priority", "使用偏好")}
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                {Object.entries(priorities).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {t("Min quant", "最低量化")}
            <select
              value={minQuant}
              onChange={(e) => setQuant(+e.target.value as 3 | 4)}
            >
              <option value="4">Q4</option>
              <option value="3">Q3+</option>
            </select>
          </label>
          <label>
            {t("Min tok/s", "最低 tok/s")}
            <select value={minRate} onChange={(e) => setRate(+e.target.value)}>
              {[5, 10, 15, 20, 30, 50, 75, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Min context", "最短上下文")}
            <select
              value={minContext}
              onChange={(e) => setContext(+e.target.value)}
            >
              {[4, 8, 16, 32, 64, 128, 256].map((n) => (
                <option key={n} value={n * 1024}>
                  {n}K
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Users", "并发用户")}
            <select
              value={users}
              onChange={(e) => setUsers(+e.target.value as Users)}
            >
              {userCounts.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        {reverse ? (
          <label className="advice-server">
            <input
              type="checkbox"
              checked={servers}
              onChange={(e) => setServers(e.target.checked)}
            />
            {t("Include server GPUs and modules", "包含服务器显卡和加速模块")}
          </label>
        ) : (
          <small>
            {t(
              "Task filters use checkpoint names or documented language support. Test answer quality yourself.",
              "按模型命名或公开的语言支持筛选。回答质量需自行验证。",
            )}
          </small>
        )}
        <div className="advice-results" aria-live="polite">
          {open && !picks.length && !plans.length && <small>{empty}</small>}
          {picks.map((x) => (
            <button
              type="button"
              key={x.model.repo}
              onClick={() => onPick(x.model, x)}
            >
              <span>
                <b>{x.model.name}</b> · Q4 {x.model.weights} GB
                <Metrics x={x} />
                {priority === "sessions" && (
                  <small>
                    {t(
                      `≈ ${x.sessions} sessions at 4K and 15 tok/s`,
                      `按 4K 和 15 tok/s 估算约 ${x.sessions} 个会话`,
                    )}
                  </small>
                )}
              </span>
              <span>{t("Pick", "选择")} →</span>
            </button>
          ))}
          {plans.map(
            ({ reasons: badges, estimate: x, rig, added, removed, watts }) => {
              const card = (added || removed) && rig.filter(Boolean).at(-1);
              const count = removed
                ? rig.filter((p) => p?.type === "GPU").length
                : added;
              const change = !card
                ? t("Keep this setup", "保留现有配置")
                : (removed
                    ? t(
                        `Remove ${removed} · Final GPUs: `,
                        `移除 ${removed} 张显卡，最终使用 `,
                      )
                    : t("Add ", "加装 ")) +
                  `${count} × ${card.name} (${card.vram} GB)`;
              return (
                <button
                  type="button"
                  key={badges[0]}
                  onClick={() =>
                    card ? onApply(rig, x.model, x) : onPick(x.model, x)
                  }
                >
                  <span>
                    <b>{badges.map((key) => reasons[key]).join(" · ")}</b>
                    {watts !== null && ` · ${watts} W`}
                    <span>{change}</span>
                    <Metrics x={x} />
                  </span>
                  <span>{card ? t("Apply", "应用") : t("Pick", "选择")} →</span>
                </button>
              );
            },
          )}
        </div>
        <small>
          {t(
            "Speed filters use the per-user midpoint at 4K. Longer contexts may be slower. The report inherits your deployment and users.",
            "按每人 4K 上下文的估算速度中值筛选，长上下文可能更慢。报告会沿用部署方式和并发人数。",
          )}
        </small>
        {reverse && (
          <small>
            {t(
              "Tests up to four identical new GPUs. Watts sum all selected parts’ ratings. Check slots, power, cooling and runtime support before upgrading.",
              "最多尝试新增四张同型号显卡。功耗为所选部件标称功率之和。升级前需核对插槽、供电、散热和软件兼容性。",
            )}
          </small>
        )}
      </div>
    </details>
  );
}
