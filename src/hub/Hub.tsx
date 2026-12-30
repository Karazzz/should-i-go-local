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
  return (
    <details className="hub-launch">
      <summary>{t("Run locally", "在本地运行")}</summary>
      {!run ? (
        <div>
          {t(
            "No command available. Check memory and runtime support.",
            "暂无可用命令，请检查内存容量和推理软件兼容性。",
          )}
        </div>
      ) : (
        <>
          <div>
            llama.cpp · {t("4K tokens per user", "每人 4K 词元")} ·{" "}
            {run.template
              ? t(
                  "Template: replace the file path with your compatible local GGUF.",
                  "模板：请把文件路径替换为本地兼容的 GGUF。",
                )
              : t(
                  "Running this may download model weights from Hugging Face.",
                  "运行时可能从 Hugging Face 下载模型权重。",
                )}
          </div>
          <Command key={run.llama} text={run.llama} />
          <div>
            {t(
              "Verify model support and device order with llama-cli --list-devices. Layer placement is approximate.",
              "请确认模型兼容性，用 llama-cli --list-devices 核对设备顺序。层分配仅为估算。",
            )}
          </div>
          {run.ollama && (
            <>
              <div>
                {t(
                  "Ollama may download weights and uses its own context and device settings.",
                  "Ollama 可能下载权重，并使用自己的上下文和设备设置。",
                )}
              </div>
              <Command key={run.ollama} text={run.ollama} />
            </>
          )}
        </>
      )}
    </details>
  );
}
