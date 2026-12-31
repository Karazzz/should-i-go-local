import { useEffect, useRef, useState } from "react";
import { Modal, useLocale } from "../ui";
import type { Model, Part } from "../setup/capacity";
import type { Estimate } from "../setup/performance";
import { fetchModel, HubError, parseRepo, type HubModel } from "./import";
import { commands, manualGB } from "./commands";
import "./hub.css";

type Props = { initial: string; onModel: (m: Model) => void };
export function Hub(props: Props) {
  const { t } = useLocale();
  const [open, setOpen] = useState(!!props.initial);
  const title = t("Import from Hugging Face", "从 Hugging Face 导入");
  return (
    <>
      <button type="button" id="importModel" onClick={() => setOpen(true)}>
        ＋ {title}
      </button>
      {open && (
        <Modal title={title} close={() => setOpen(false)}>
          <ImportForm
            initial={props.initial}
            onModel={(m) => {
              props.onModel(m);
              setOpen(false);
            }}
          />
        </Modal>
      )}
    </>
  );
}

function ImportForm({ initial, onModel }: Props) {
  const { t } = useLocale();
  const [input, setInput] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<HubError["code"]>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const id = parseRepo(input);
  async function load() {
    if (!id || busy) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError(undefined);
    let model: HubModel;
    try {
      model = await fetchModel(id, fetch, controller.signal);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof HubError ? e.code : "network");
      return;
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
    if (controller.signal.aborted) return;
    onModel(model);
  }
  return (
    <div className="hub-import">
      <small>
        {t(
          "Import sends the public repo ID to huggingface.co for metadata and config, including a linked base model if needed. No weights or account access.",
          "确认导入后，会向 huggingface.co 查询公开仓库及必要的基座模型元数据与配置。无需登录，不下载权重。",
        )}
      </small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load();
        }}
      >
        <input
          aria-label={t(
            "Hugging Face model ID or URL",
            "Hugging Face 模型 ID 或链接",
          )}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(undefined);
          }}
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
          maxLength={220}
          placeholder="Qwen/Qwen3-8B-GGUF"
        />
        <button type="submit" disabled={busy || !id}>
          {busy ? t("Checking…", "查询中…") : t("Confirm import", "确认导入")}
        </button>
      </form>
      <div role="status">
        {input && !id
          ? t(
              "Enter owner/model or its https://huggingface.co/ page URL.",
              "请输入 作者/模型 或 https://huggingface.co/ 模型主页链接。",
            )
          : error === "unsupported"
            ? t(
                "Use a public dense text-generation model with a compatible config and known size.",
                "请选择公开的稠密文本生成模型，需有兼容的配置和大小信息。",
              )
            : error
              ? t(
                  "Could not read this public model. Check the ID and connection.",
                  "无法读取公开模型，请检查仓库 ID 和网络。",
                )
              : null}
      </div>
    </div>
  );
}

function Command({ text }: { text: string }) {
  const { t } = useLocale();
  const [state, setState] = useState<"ok" | "manual">();
  return (
    <div className="hub-command">
      <code>{text}</code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("ok");
          } catch {
            setState("manual");
          }
        }}
      >
        {state === "ok"
          ? t("Copied", "已复制")
          : state === "manual"
            ? t("Select text to copy", "请选中命令复制")
            : t("Copy", "复制")}
      </button>
    </div>
  );
}

export function Launch({
  estimate,
  parts,
}: {
  estimate: Estimate;
  parts: Part[];
}) {
  const { t } = useLocale();
  const run = commands(estimate, parts);
  const { model, variant, weights, quant, shortfall } = estimate;
  const size = (Math.ceil(weights * 100) / 100).toString();
  const gap = Math.ceil(shortfall * 10) / 10;
  const guide = !estimate.context
    ? t(
        `Q${quant} at 4K per user needs ${gap} GB more memory. Choose a smaller model or change deployment before downloading.`,
        `每人 4K 上下文时，Q${quant} 还缺 ${gap} GB 内存。下载前请换小模型或调整部署方式。`,
      )
    : weights >= manualGB
      ? t(
          `Plan for ${size} GB of weights alone. Check free disk space, all shards and device placement with the model's deployment guide before downloading.`,
          `仅权重就有 ${size} GB。下载前请按模型部署文档核对可用磁盘空间、完整分片和设备分配。`,
        )
      : estimate.grade === "no"
        ? t(
            "Compression or speed falls below the recommended range. Try a smaller model at Q4.",
            "压缩程度或速度未达到推荐标准。建议改用较小模型的 Q4 版本。",
          )
        : !variant
          ? t(
              "No complete GGUF file was verified. Import a public GGUF repository to check its files and sizes.",
              "未核实完整的 GGUF 文件。可导入公开 GGUF 仓库核对文件和大小。",
            )
          : t(
              `Check ${variant.format} (${size} GB) against the runtime's supported architectures and device placement. Follow the publisher's instructions for this configuration.`,
              `请核对推理工具对 ${variant.format}（${size} GB）、模型架构和设备分配的支持，并参照发布者的部署说明。`,
            );
  const desktop =
    estimate.users === 1 &&
    (estimate.fit === "single" || estimate.fit === "cpu");
  const terminal = run && (
    <>
      {run.ollama && desktop && (
        <>
          <p>
            <a
              href="https://ollama.com/download"
              target="_blank"
              rel="noreferrer"
            >
              {t("Install Ollama", "安装 Ollama")} ↗
            </a>
            {t(
              ", then run this in a terminal. Ollama downloads the model if needed and uses its own context and device settings.",
              "，然后在终端运行下方命令。Ollama 会按需下载模型，并自行设置上下文和设备。",
            )}
          </p>
          <Command key={run.ollama} text={run.ollama} />
        </>
      )}
      <p>
        <a
          href="https://github.com/ggml-org/llama.cpp/releases"
          target="_blank"
          rel="noreferrer"
        >
          {t("Install llama.cpp", "安装 llama.cpp")} ↗
        </a>
        {t(
          ", then run this in a terminal (4K per user). ",
          "，然后在终端运行下方命令（每人 4K 上下文）。",
        )}
        {t(
          "Check the backend and device order first. Download: ",
          "请先核对硬件后端和设备顺序。将下载：",
        )}
        <a
          href={`https://huggingface.co/${variant!.repo}/blob/main/${variant!.file}`}
          target="_blank"
          rel="noreferrer"
        >
          {variant!.format} · {size} GB ↗
        </a>
        {estimate.users > 1 &&
          t(
            " · Open http://127.0.0.1:8080 after startup.",
            " · 启动后打开 http://127.0.0.1:8080。",
          )}
      </p>
      <Command key={run.llama} text={run.llama} />
    </>
  );
  return (
    <div className="optionRow" role="region" aria-labelledby="launchTitle">
      <b id="launchTitle">
        {run ? t("Run it now", "立即运行") : t("Deployment guide", "部署指南")}
      </b>
      <div className="hub-launch">
        {!run ? (
          <p>
            {guide}{" "}
            {estimate.context > 0 && (
              <a
                href={`https://huggingface.co/${model.repo}`}
                target="_blank"
                rel="noreferrer"
              >
                {t("Model card", "模型说明")} ↗
              </a>
            )}
          </p>
        ) : desktop ? (
          <>
            <ol>
              <li>
                <a
                  href="https://lmstudio.ai/download"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("Download and install LM Studio", "下载并安装 LM Studio")}{" "}
                  ↗
                </a>
              </li>
              <li>
                {t("In Discover, search for ", "在 Discover 中搜索 ")}
                <b>{variant!.repo}</b> ({estimate.model.name})
                {t(
                  ` and select ${variant!.format} (${size} GB). Set context to 4K.`,
                  `，选择 ${variant!.format}（${size} GB），并将上下文设为 4K。`,
                )}
              </li>
              <li>
                {t(
                  "Open Chat, select the downloaded model and send a message.",
                  "打开 Chat，选择已下载的模型，发送第一条消息。",
                )}
              </li>
            </ol>
            <div className="terminal">
              <b>
                {t("Terminal commands", "终端命令")} ·{" "}
                {run.ollama && "Ollama / "}
                llama.cpp
              </b>
              {terminal}
            </div>
          </>
        ) : (
          terminal
        )}
      </div>
    </div>
  );
}
