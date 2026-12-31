import type { ReactNode } from "react";
import { Help, useLocale } from "../ui";
import type { Part } from "../setup/capacity";
import {
  userCounts,
  gradeTitles,
  type Deployment,
  type Estimate,
  type Users,
} from "../setup/performance";
import { Recommendations } from "./Recommendations";
import { MemoryCharts } from "./MemoryCharts";

function Gauge({
  title,
  help,
  value,
  note,
  fraction,
  good,
}: {
  title: string;
  help: string;
  value: string;
  note: string;
  fraction: number;
  good: boolean;
}) {
  return (
    <div className={"gauge" + (good ? " good" : "")}>
      <div>
        {title} <Help text={help} />
      </div>
      <strong>{value}</strong>
      <div className="track">
        <div style={{ width: `${Math.min(100, 100 * fraction)}%` }} />
      </div>
      <small>{note}</small>
    </div>
  );
}
export function Report({
  parts,
  result: x,
  setChoice,
  setUsers,
  share,
  children,
}: {
  parts: Part[];
  result: Estimate;
  setChoice: (d: Deployment) => void;
  setUsers: (n: Users) => void;
  share: () => void;
  children?: ReactNode;
}) {
  const { t } = useLocale();
  const { model: m, deployment, users } = x;
  const modes: [Deployment, string][] = [
    ["single", t("Single GPU", "单卡推理")],
    ["split", t("Multi-GPU split", "跨卡切分")],
    ["cpu", t("CPU only", "纯 CPU")],
    ["offload", t("RAM offload", "内存卸载")],
    ["expert", t("Expert offload", "专家卸载")],
  ];
  const deploymentTitle = t("Deployment", "部署方式");
  const usersTitle = t("Concurrent users", "并发用户");
  const missing = Math.ceil(x.shortfall * 10) / 10;
  const speed = x.rate ?? 0;
  const title = gradeTitles[x.grade];
  const reason = !x.context
    ? t(
        `This setup needs ${missing} GB more memory for Q${x.quant} at 4K per user.`,
        `按每人 4K 上下文计算，当前部署方式即使用 Q${x.quant} 也还缺约 ${missing} GB 容量。`,
      )
    : x.quant <= 2
      ? t(
          "It fits only with heavy compression at this setting. Try a smaller model.",
          "这个设置压缩过重，建议换更小的模型。",
        )
      : m.diffusion
        ? t(
            "Diffusion generates text in blocks. Measure speed with a compatible runtime.",
            "扩散模型按块生成文本，请用支持该模型的推理软件实测速度。",
          )
        : x.fit === "offload" && (m.active ?? 1) < 1
          ? t(
              "Speed depends on which experts run in system RAM. Test this placement locally.",
              "速度取决于哪些专家放在内存里，建议在本机实测。",
            )
          : !x.speed
            ? t(
                "Missing bandwidth data. Confirm the memory settings or run a benchmark.",
                "缺少带宽数据，请核对内存参数或实测速度。",
              )
            : speed < 5
              ? t(
                  "Expect long waits between words. Try a smaller model.",
                  "回复会明显停顿。建议换小一档的模型。",
                )
              : x.pace === "slow"
                ? t(
                    "Slow replies. Try short roleplay turns; longer tasks may feel sluggish.",
                    "回复较慢。可以尝试短轮次角色扮演，长任务需要更多等待。",
                  )
                : !x.green.quant
                  ? t(
                      "Strong compression may reduce answer quality. A smaller model could fit at Q4.",
                      "压缩可能影响回答质量。换小一档的模型有机会用上 Q4。",
                    )
                  : !x.green.context
                    ? t(
                        "Good for shorter exchanges. Long documents will need a smaller context window.",
                        "适合短对话，长文档需要分段。",
                      )
                    : !x.green.speed
                      ? t(
                          "Usable for conversation. Long answers may take a while.",
                          "可用于日常交谈，生成长回复需要一些耐心。",
                        )
                      : x.conditional
                        ? t(
                            "Looks promising. Test this model and runtime together before relying on the speed.",
                            "预计可用，建议用目标模型与推理软件实测确认。",
                          )
                        : t(
                            "Fast replies with room for long conversations.",
                            "回复流畅，也有足够空间保留长对话。",
                          );
  return (
    <section id="performance" tabIndex={-1} aria-labelledby="rating">
      <div className="reportHead">
        <div aria-live="polite">
          <a
            href={"https://huggingface.co/" + m.repo}
            target="_blank"
            rel="noreferrer"
          >
            {m.name} ↗
          </a>
          <h2 id="rating">{title}</h2>
          <p>{reason}</p>
        </div>
        <button id="shareReport" onClick={share}>
          {t("Share build", "分享配置")} <span aria-hidden="true">↗</span>
        </button>
      </div>
      <div className="assessmentControls">
        <div className="optionRow" role="group" aria-label={deploymentTitle}>
          <b>
            {deploymentTitle}{" "}
            <Help
              text={t(
                "Use the largest GPU, split across GPUs or run on CPU. RAM offload moves part of the model to system memory. Expert offload needs a mixture-of-experts model and both CPU and GPU.",
                "可用显存最大的单卡、多卡分层或纯 CPU。内存卸载把部分权重移到内存。专家卸载还需要混合专家模型，且同时配置 CPU 和显卡。",
              )}
            />
          </b>
          <div className="choices">
            {modes.map(([id, label]) => (
              <button
                key={id}
                type="button"
                disabled={!x.available[id]}
                aria-pressed={deployment === id}
                onClick={() => setChoice(id)}
              >
                {label}
              </button>
            ))}
            {m.lookup && (
              <div className="lookupNote">
                <b>
                  {m.lookup} · {t("Table placement", "查找表放置")}
                </b>{" "}
                {t(
                  "Keep the table with the weights. To free VRAM, use a runtime that can place the table in system RAM and check RAM separately. Expert offload alone does not move this table. The total already includes it.",
                  "默认随权重加载。若要节省显存，请用支持查找表卸载的推理工具将表放入系统内存，并单独核对内存余量。专家卸载不会自动迁移此表。总容量已包含这部分权重。",
                )}{" "}
                <a
                  href={`https://huggingface.co/${m.repo}/blob/main/config.json`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("Config", "模型配置")} ↗
                </a>
              </div>
            )}
          </div>
        </div>
        <div className="optionRow" role="group" aria-label={usersTitle}>
          <b>
            {usersTitle}{" "}
            <Help
              text={t(
                "Users share one copy of the model. Each needs a separate 4K cache. Speed is divided equally, assuming no batching gains.",
                "多人共享一份模型权重，每人单独预留 4K 上下文缓存。速度按人数均分，暂不计入批处理加速。",
              )}
            />
          </b>
          <div className="choices">
            {userCounts.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={users === n}
                onClick={() => setUsers(n)}
              >
                {t(n === 1 ? "1 user" : `${n} users`, `${n} 人`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="gauges">
        <MemoryCharts estimate={x} />
        <Gauge
          title={
            users === 1
              ? t("Output speed", "生成速度")
              : t("Speed per user", "每人生成速度")
          }
          help={t(
            "How quickly the answer appears once it starts. Below 5 tokens/s feels slow, 15 is usable, 50 is fast. Longer conversations can slow it down.",
            "开始回答后，每秒能输出多少文字片段。低于 5 比较慢，15 可用，50 很流畅。长对话会变慢。",
          )}
          value={x.speed ? `≈ ${Math.floor(speed * 10) / 10} tok/s` : "—"}
          good={x.green.speed}
          fraction={speed / 50}
          note={
            x.speed
              ? `${x.speed.join("–")} tok/s · 4K`
              : t("Speed unavailable", "暂无速度估算")
          }
        />
      </div>
      <Recommendations parts={parts} estimate={x} />
      {children}
    </section>
  );
}
