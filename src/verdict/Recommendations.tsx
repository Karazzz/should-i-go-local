import { Help, useLocale } from "../ui";
import type { Part } from "../setup/capacity";
import { gpuDevices, type Estimate } from "../setup/performance";

type Option = {
  name: string;
  recommended: boolean;
  detail: string;
  url?: string;
};

// These are comfort targets for text generation, not benchmarks of model skills.
const tasks: [
  en: string,
  zh: string,
  speed: number,
  contextK: number,
  minQuant: number,
  minQ4GB?: number,
][] = [
  ["Everyday chat", "日常聊天", 5, 4, 3],
  ["Roleplay", "角色扮演", 5, 4, 3],
  ["Brainstorming", "头脑风暴", 10, 4, 3],
  ["Email drafts", "邮件起草", 10, 4, 3],
  ["Translation", "翻译", 15, 4, 4],
  ["Proofreading", "校对润色", 15, 8, 4],
  ["Office & summaries", "办公与摘要", 15, 8, 3],
  ["Creative writing", "创意写作", 15, 16, 4],
  ["Study help", "学习辅导", 15, 8, 4, 3],
  ["Data extraction", "结构化信息提取", 15, 8, 4],
  ["Meeting notes", "会议纪要整理", 15, 16, 4],
  ["Document Q&A", "长文档问答", 15, 32, 4],
  ["Coding", "编程", 25, 16, 4, 3],
  ["Code review", "代码审查", 25, 32, 4, 3],
  ["Multi-document research", "多文档综合分析", 25, 64, 4, 3],
];

function Options({
  title,
  items,
  help,
}: {
  title: string;
  items: Option[];
  help?: string;
}) {
  const { t } = useLocale();
  return (
    <div className="optionRow">
      <b>
        {title} {help && <Help text={help} />}
      </b>
      <ul aria-label={title}>
        {items.map(({ name, recommended, detail, url }) => {
          const status = recommended
            ? t("Recommended", "推荐")
            : t("Not recommended", "暂不推荐");
          const mark = (
            <span aria-hidden="true">{recommended ? "✓" : "–"}</span>
          );
          const explanation = `${name} · ${status}${t(". ", "。")}${detail}`;
          return (
            <li
              key={name}
              className="recommendation"
              data-recommended={recommended}
            >
              {url ? (
                <>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${name} · ${status}`}
                  >
                    {mark} {name} ↗
                  </a>
                  <Help text={explanation} />
                </>
              ) : (
                <Help text={explanation}>
                  {mark}
                  {name}
                  <span className="visuallyHidden"> · {status}</span>
                </Help>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Recommendations({
  parts,
  estimate: x,
}: {
  parts: Part[];
  estimate: Estimate;
}) {
  const { t } = useLocale();
  const usable = x.grade !== "no";
  const noReason = !x.context
    ? t(
        "Not enough memory for 4K per user.",
        "容量不足，无法为每人预留 4K 上下文。",
      )
    : x.quant <= 2
      ? t(
          "Q2 loses too much detail. Try a smaller model.",
          "Q2 压缩过重，建议换小一档的模型。",
        )
      : t(
          "Below 5 tok/s. Try a smaller model.",
          "低于 5 tok/s，建议换小一档的模型。",
        );
  const option = (
    name: string,
    match: boolean,
    detail: string,
    url?: string,
  ): Option => ({
    name,
    recommended: usable && match,
    detail: usable ? detail : noReason,
    url,
  });
  const gpu = gpuDevices(parts)[0];
  const nvidia = x.deployment !== "cpu" && gpu?.brand === "NVIDIA";
  const desktop = x.fit === "cpu" || x.fit === "single";
  const canServe = x.sessions >= Math.max(2, x.users);
  const modernNvidia =
    nvidia &&
    /^(RTX (?:[345]\d|A|PRO|\d{4} .*Ada)|[ABHL]\d|GB\d)/.test(gpu.name);
  const software = [
    option(
      "Ollama",
      desktop || (x.fit === "offload" && !x.experts),
      t(
        "Run models from the terminal or a local API. Try it for CPU, single-GPU or simple RAM offload setups.",
        "可通过命令行或本地 API 运行模型，适合纯 CPU、单卡或简单的内存卸载。",
      ),
      "https://ollama.com/",
    ),
    option(
      "LM Studio",
      desktop,
      t(
        "Desktop app for browsing models and chatting locally. A good starting point for CPU or single-GPU setups.",
        "可在桌面应用里浏览模型、本地对话，适合纯 CPU 或单卡入门。",
      ),
      "https://lmstudio.ai/",
    ),
    option(
      "llama.cpp",
      !!x.context,
      t(
        "Try a compatible GGUF file on CPU or GPU. Check model support first.",
        "适合在 CPU 或 GPU 上试跑 GGUF 文件，请先核对模型支持。",
      ),
      "https://github.com/ggml-org/llama.cpp",
    ),
    option(
      "KoboldCpp",
      !x.experts && (x.rate ?? 0) >= 5,
      t(
        "Local web interface for roleplay and writing with compatible GGUF models. Aim for at least 5 tok/s without expert offload.",
        "适合用兼容的 GGUF 模型在本地网页上角色扮演和写作。建议至少 5 tok/s，且无需专家卸载。",
      ),
      "https://github.com/LostRuins/koboldcpp",
    ),
    option(
      "Strata",
      x.experts &&
        /^Qwen3\.[56]/.test(x.model.name) &&
        nvidia &&
        (gpu.vram ?? 0) >= 12,
      t(
        "Consider for Qwen3.5/3.6 expert offload with at least 12 GB of NVIDIA VRAM. Verify support first.",
        "Qwen3.5/3.6 专家卸载且 NVIDIA 显存至少 12 GB 时可尝试，需核对具体支持。",
      ),
      "https://github.com/Niko1221/Strata",
    ),
    option(
      "vLLM",
      canServe && nvidia,
      t(
        "For concurrent NVIDIA serving, allow 4K and 15 tok/s per user for at least two users.",
        "适合 NVIDIA 并发服务，按至少两人、每人 4K 上下文和 15 tok/s 预留。",
      ),
      "https://docs.vllm.ai/",
    ),
    option(
      "SGLang",
      modernNvidia && canServe,
      t(
        "Try serving concurrent requests on a recent NVIDIA GPU with room for two or more sessions. Check the supported model formats.",
        "适合在较新的 NVIDIA 显卡上处理并发请求，建议至少能跑两路会话。请核对模型格式。",
      ),
      "https://docs.sglang.ai/",
    ),
    option(
      "TensorRT-LLM",
      modernNvidia &&
        (gpu.vram ?? 0) >= 24 &&
        x.sessions >= Math.max(4, x.users),
      t(
        "For optimized NVIDIA serving, we suggest 24 GB or more VRAM and four or more sessions. Check GPU and checkpoint support before conversion.",
        "适合优化 NVIDIA 推理服务，这里建议至少 24 GB 显存、能跑四路会话。转换前请核对显卡和模型支持。",
      ),
      "https://nvidia.github.io/TensorRT-LLM/",
    ),
  ];
  const scenarios = tasks.map(([en, zh, speed, k, q, size = 0]) => {
    const enough =
      x.rate !== null &&
      x.rate >= speed &&
      x.context >= k * 1024 &&
      x.quant >= q &&
      x.model.weights >= size;
    const requirements =
      `≥ ${speed} tok/s · ≥ ${k}K · ≥ Q${q}` +
      (size ? ` · ${t("Q4 weights", "Q4 权重")} ≥ ${size} GB` : "");
    return option(
      t(en, zh),
      enough,
      (x.rate === null ? t("Measure speed first. ", "请先实测速度。") : "") +
        requirements,
    );
  });
  return (
    <div className="recommendations">
      <div className="legend">
        <b>✓ {t("Recommended", "推荐")}</b>
        <span>– {t("Not recommended", "暂不推荐")}</span>
        <span>{t("Hover or tap for details", "悬停或点按查看依据")}</span>
      </div>
      <Options
        title={t("Software Recommended", "推荐软件")}
        help={t(
          "Downloading a model alone isn’t enough. You need compatible software to load the model and give you a chat interface.",
          "仅仅下载模型还不能使用它。你需要安装配套的软件来加载模型，并提供聊天界面。",
        )}
        items={software}
      />
      <Options title={t("Use cases", "使用场景")} items={scenarios} />
    </div>
  );
}
