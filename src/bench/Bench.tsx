import { useRef, useState } from "react";
import type { Part } from "../setup/capacity";
import type { Estimate } from "../setup/performance";
import { useLocale } from "../ui";
import {
  community,
  compatible,
  contribution,
  maxBytes,
  parseBench,
  type LocalRun,
} from "./results";
import "./bench.css";

type Props = { estimate: Estimate; parts: Part[] };
const repo = import.meta.env.VITE_REPO_URL?.replace(/\/$/, "");
const github = /^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(repo ?? "")
  ? repo
  : null;

function Comparison({
  run,
  estimate,
}: {
  run: NonNullable<LocalRun["candidate"]>;
  estimate: Estimate;
}) {
  const { t } = useLocale();
  const { rate, speed } = estimate;
  const delta = rate && Math.round(100 * (run.tokPerSec / rate - 1));
  return (
    <div className="benchComparison">
      <b>{run.tokPerSec.toFixed(2)} tok/s</b> · {run.devices.join(" + ")} ·{" "}
      {run.quant} · {run.backend} · b{run.build} · {run.threads}{" "}
      {t("threads", "线程")}
      <div>
        {speed && delta !== null
          ? `${t("Estimate", "估算")} ${speed.join("–")} tok/s · ${delta > 0 ? "+" : ""}${delta}% ${t("vs. midpoint", "相对估算中值")}`
          : t("Estimate unavailable", "暂无估算")}
      </div>
    </div>
  );
}

function Preview({ run }: { run: NonNullable<LocalRun["candidate"]> }) {
  const { t } = useLocale();
  const [show, setShow] = useState(false);
  const json = JSON.stringify(run, null, 2);
  return (
    <div>
      <button type="button" aria-expanded={show} onClick={() => setShow(!show)}>
        {show
          ? t("Close preview", "关闭预览")
          : t("Preview contribution", "预览贡献数据")}
      </button>
      {show && (
        <>
          <div>
            {t(
              "Verify the model, quantization and active devices. Only the fields below will be downloaded. Nothing is uploaded.",
              "请核实模型、量化和实际参与计算的设备。仅下载下列字段，不会自动上传。",
            )}
          </div>
          <pre>{json}</pre>
          <a
            download="benchmark.json"
            href={`data:application/json;charset=utf-8,${encodeURIComponent(json)}`}
          >
            {t("Download sanitized JSON", "下载脱敏 JSON")}
          </a>
          <div>
            {t(
              "To contribute publicly, fork the repository on GitHub, append this object to benchmarks/community.json and open a pull request. Never attach the original file.",
              "如需公开贡献，请在 GitHub 上派生仓库，将此对象追加到 benchmarks/community.json 数组并发起拉取请求。切勿附上原始文件。",
            )}{" "}
            {github && (
              <a href={`${github}/pulls`} target="_blank" rel="noreferrer">
                {t("GitHub pull requests", "GitHub 拉取请求")} ↗
              </a>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function Bench({ estimate: x, parts }: Props) {
  const { t } = useLocale();
  const [runs, setRuns] = useState<LocalRun[]>([]);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(0);
  const matches = compatible(community, x, parts);
  async function load(file?: File) {
    const id = ++pending.current;
    setRuns([]);
    setError(false);
    setBusy(!!file);
    if (!file) return;
    try {
      if (file.size > maxBytes) throw new Error();
      const text = await file.text();
      if (pending.current === id) setRuns(parseBench(text));
    } catch {
      if (pending.current === id) setError(true);
    } finally {
      if (pending.current === id) setBusy(false);
    }
  }
  return (
    <details className="bench">
      <summary>
        {t("Benchmarks", "实测对比")} · llama.cpp
        {matches.length > 0 &&
          ` · ${t("Community", "社区匹配")}: ${matches.length}`}
      </summary>
      <div className="benchBody">
        <div>{t("Community measurements", "社区实测")} · tg128 @ 4K</div>
        {matches.length ? (
          matches.map((run, i) => <Comparison key={i} run={run} estimate={x} />)
        ) : (
          <div>
            {t("No compatible community runs yet.", "暂无匹配的社区实测数据。")}
          </div>
        )}
        <div>
          {t(
            "Run locally with a trusted GGUF. Import stays in this tab and does not change the estimate.",
            "请在本机使用可信的 GGUF 测试。导入结果仅保留在当前标签页，不会改变估算。",
          )}
        </div>
        <code>
          llama-bench -m "MODEL.gguf" -p 512 -n 128 -d 4096 -o json &gt;
          bench.json
        </code>
        <div>
          {t(
            "Keep the original model and quantization in the filename. For CPU only add -ngl 0 -dev none before -o.",
            "文件名请保留原模型名和量化格式。纯 CPU 测试请在 -o 前加 -ngl 0 -dev none。",
          )}
        </div>
        <div className="benchActions">
          <label>
            {t("Import llama-bench JSON", "导入 llama-bench JSON")}
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (file) void load(file);
              }}
            />
          </label>
          {(runs.length > 0 || busy || error) && (
            <button type="button" onClick={() => void load()}>
              {t("Clear", "清除")}
            </button>
          )}
        </div>
        {busy && <div role="status">{t("Reading…", "读取中…")}</div>}
        {error && (
          <div role="alert">
            {t(
              "Use llama-bench -o json (up to 1 MB and 256 rows).",
              "请使用 llama-bench -o json 输出（最多 1 MB、256 条）。",
            )}
          </div>
        )}
        {!!runs.length && (
          <>
            <b>{t("Local measurements", "本机实测")}</b>
            <div>
              {t(
                "Only verified single-user tg128 @ 4K matches can be compared or exported. Other rows are local only.",
                "仅可对比或导出通过匹配检查的单用户 tg128 @ 4K 记录，其余仅供本机查看。",
              )}
            </div>
            <div className="benchRuns">
              {runs.map((run, i) => {
                const match = contribution(run, x, parts);
                const kind = {
                  pp: t("Prompt", "提示词处理"),
                  tg: t("Generation", "生成"),
                  pg: t("Combined", "混合"),
                }[run.kind];
                return (
                  <div key={i}>
                    #{i + 1} · {kind} {run.prompt > 0 && `pp${run.prompt} `}
                    {run.generated > 0 && `tg${run.generated} `}@{" "}
                    {run.depth ?? "?"}
                    {match ? (
                      <>
                        <Comparison run={match} estimate={x} />
                        <Preview run={match} />
                      </>
                    ) : (
                      <>
                        {" "}
                        · <b>{run.rate.toFixed(2)} tok/s</b> ·{" "}
                        {t("Local only", "仅本机")}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </details>
  );
}
