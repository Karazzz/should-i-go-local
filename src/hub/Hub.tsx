import { useEffect, useRef, useState } from "react";
import { Modal, useLocale } from "../ui";
import type { Model, Part } from "../setup/capacity";
import type { Estimate } from "../setup/performance";
import { fetchModel, HubError, parseRepo, type HubModel } from "./import";
import { commands } from "./commands";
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
        {run.template
          ? t(
              `Template: first download a compatible Q${estimate.quant} GGUF for ${estimate.model.name} and replace the file path below.`,
              `命令模板：请先下载 ${estimate.model.name} 兼容的 Q${estimate.quant} GGUF 文件，并替换下方路径。`,
            )
          : t(
              "This can download model weights from Hugging Face.",
              "执行时可能从 Hugging Face 下载模型权重。",
            )}
      </p>
      <Command key={run.llama} text={run.llama} />
    </>
  );
  return (
    <div className="optionRow" role="region" aria-labelledby="launchTitle">
      <b id="launchTitle">{t("Run it now", "立即运行")}</b>
      <div className="hub-launch">
        {!run || estimate.grade === "no" ? (
          <p>
            {t(
              "No recommended launch for this setup. Check memory and software support, or try a smaller model.",
              "当前配置暂无推荐的启动方案。请检查容量和软件兼容性，或尝试更小的模型。",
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
                <b>{estimate.model.name}</b>
                {t(
                  ` and download a compatible Q${estimate.quant} GGUF if available.`,
                  `，如有兼容的 Q${estimate.quant} GGUF 文件，请下载。`,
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
