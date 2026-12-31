import type { Model, Variant } from "../setup/capacity";

export type HubModel = Model & {
  repoCreated?: string;
  q4Source: "estimate" | "gguf";
  ggufFile?: string;
  configRepo: string;
};

const origin = "https://huggingface.co";
// Match the complete input before any URL decoding or dot-segment normalization.
export function parseRepo(input: string): string | null {
  if (typeof input !== "string" || input.length > 220) return null;
  const id = input.startsWith(origin + "/")
    ? input.slice(origin.length + 1).replace(/\/$/, "")
    : input;
  const parts = id.split("/");
  if (
    parts.length !== 2 ||
    /^(api|spaces|datasets|models|collections|organizations|settings|users)$/i.test(
      parts[0],
    ) ||
    Object.hasOwn(Object.prototype, parts[0]) ||
    parts.some(
      (s) =>
        !/^[a-zA-Z0-9_][a-zA-Z0-9._-]{0,95}$/.test(s) ||
        /--|\.\.|[.-]$|\.git$/i.test(s),
    )
  )
    return null;
  return id;
}

export class HubError extends Error {
  readonly code: "invalid" | "unsupported" | "network";
  constructor(code: HubError["code"]) {
    super(code);
    this.code = code;
  }
}

function requireData(valid: unknown): asserts valid {
  if (!valid) throw new HubError("unsupported");
}
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function integer(n: unknown, max: number, min = 1) {
  requireData(
    typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max,
  );
  return n;
}
function inspect(repo: string, data: unknown) {
  const info = record(data);
  requireData(
    info.id === repo &&
      info.private === false &&
      !info.gated &&
      !info.disabled &&
      (!info.pipeline_tag || info.pipeline_tag === "text-generation") &&
      !(Array.isArray(info.tags) && info.tags.includes("peft")) &&
      Array.isArray(info.siblings),
  );
  const files = info.siblings.map(record);
  requireData(!files.some((f) => f.rfilename === "adapter_config.json"));
  return { info, files };
}

// Only portable relative paths can reach a shell argument in a launch command.
export function quantFile(path: unknown) {
  if (
    typeof path !== "string" ||
    path.length > 256 ||
    path
      .split("/")
      .some(
        (p) => !/^[a-zA-Z0-9_][a-zA-Z0-9._-]*$/.test(p) || p.endsWith("."),
      ) ||
    /mmproj|adapter|projector|imatrix|dspark|dflash|eagle\d*|draft|(?:^|[./_-])(?:lora|clip|vision(?!-\d+B)|mtp|engram|vocab|audio|tokenizer)(?:[./_-]|$)/i.test(
      path,
    )
  )
    return null;
  return /(?:^|[./_-])((?:UD-)?(?:[IT]?Q[1-68](?:_(?:K|NL|XXS|XS|S|M|L|XL|0|1|4|8)){0,3}|MXFP4(?:_MOE)?|F8M4))(?:\.gguf)?(?:-(\d{5})-of-(\d{5}))?\.gguf$/i.exec(
    path,
  );
}

export function readVariants(
  repo: string,
  files: Record<string, unknown>[],
): Variant[] {
  const sets = new Map<
    string,
    { format: string; count: number; sizes: Map<number, number> }
  >();
  for (const file of files) {
    const path = file.rfilename;
    // A .partNofM set is a byte split, not a directly runnable GGUF.
    const part =
      typeof path === "string" ? /\.part(\d+)of(\d+)$/i.exec(path) : null;
    const match = quantFile(part ? String(path).slice(0, part.index) : path);
    if (typeof path !== "string" || !match) continue;
    const bytes = file.size ?? record(file.lfs).size;
    const index = Number(part?.[1] ?? match[2] ?? 1),
      count = Number(part?.[2] ?? match[3] ?? 1);
    if (
      typeof bytes !== "number" ||
      !Number.isSafeInteger(bytes) ||
      bytes <= 0 ||
      !Number.isSafeInteger(count) ||
      (part && match[2]) ||
      index < 1 ||
      index > count
    )
      continue;
    const first = part
      ? path.slice(0, part.index) +
        `.part${"1".padStart(part[1].length, "0")}of${part[2]}`
      : path.replace(/-\d{5}-of-(\d{5})\.gguf$/i, "-00001-of-$1.gguf");
    const set = sets.get(first) ?? {
      format: match[1].toUpperCase(),
      count,
      sizes: new Map<number, number>(),
    };
    set.sizes.set(index, bytes);
    sets.set(first, set);
  }
  const variants: Variant[] = [];
  for (const [file, { format, sizes, count }] of sets) {
    if (sizes.size !== count) continue;
    const bytes = [...sizes.values()].reduce((sum, n) => sum + n, 0);
    if (bytes < 1e6 || bytes > 10e12) continue;
    const bits = Number(/Q(\d)/.exec(format)?.[1] ?? 4);
    variants.push({ repo, file, format, bits, gb: bytes / 1e9 });
  }
  return variants;
}

// Prefer comparable K-quants; preserve source priority for identical formats.
const preferred = [
  "Q2_K",
  "Q3_K_M",
  "Q4_K_M",
  "Q5_K_M",
  "Q6_K",
  "Q8_0",
  "Q4_K_S",
  "Q4_K",
  "Q4_0",
  "Q4_1",
];
export function selectVariants(files: Variant[]): Variant[] {
  const rank = (format: string) => {
    const index = preferred.indexOf(format);
    return index >= 0
      ? index
      : /^Q/.test(format)
        ? 20
        : /^UD-Q/.test(format)
          ? 21
          : 22;
  };
  const groups = new Map<number, Variant[]>();
  for (const file of files) {
    const group = groups.get(file.bits) ?? [];
    group.push(file);
    groups.set(file.bits, group);
  }
  return [...groups.values()]
    .map((group) => {
      const [best, ...rest] = group.sort(
        (a, b) => rank(a.format) - rank(b.format),
      );
      const alternatives = [...new Set(rest.map((v) => v.format))].filter(
        (f) => f !== best.format,
      );
      return alternatives.length ? { ...best, alternatives } : best;
    })
    .sort((a, b) => a.bits - b.bits);
}

/** Parse HF /api/models/{repo}?blobs=true metadata and a Transformers config.json. */
export function parseModel(
  input: string,
  metadata: unknown,
  config: unknown,
): HubModel {
  const repo = parseRepo(input);
  if (!repo) throw new HubError("invalid");
  const { info, files } = inspect(repo, metadata);
  const c = record(config);
  requireData(
    Array.isArray(c.architectures) &&
      c.architectures.length === 1 &&
      typeof c.architectures[0] === "string" &&
      /^[A-Za-z0-9_]+ForCausalLM$/.test(c.architectures[0]) &&
      !/moe|mamba|hybrid|diffusion/i.test(c.architectures[0]) &&
      !c.is_encoder_decoder &&
      !c.vision_config &&
      !c.quantization_config &&
      !c.num_experts &&
      !c.num_local_experts &&
      !c.n_routed_experts &&
      !c.kv_lora_rank &&
      !c.linear_num_key_heads,
  );
  const heads = integer(c.num_attention_heads, 1024);
  const kvHeads = integer(c.num_key_value_heads ?? heads, heads);
  requireData(heads % kvHeads === 0);
  const headDim = integer(
    c.head_dim ?? integer(c.hidden_size, 131072) / heads,
    1024,
  );
  const variants = selectVariants(readVariants(repo, files));
  const q4 = variants.find((v) => v.bits === 4);
  const total = record(info.safetensors).total ?? record(info.gguf).total;
  // Missing parameter totals: derive a rough Q4 sorting baseline only.
  // The estimator and launcher use the measured files, never this projection.
  const nearest = variants
    .slice()
    .sort((a, b) => Math.abs(a.bits - 4) - Math.abs(b.bits - 4))[0];
  const size = q4
    ? { ggufFile: q4.file, weights: q4.gb, q4Source: "gguf" as const }
    : {
        q4Source: "estimate" as const,
        // Approximate five bits/parameter including scales and higher precision tensors.
        weights:
          total == null && nearest
            ? (nearest.gb * 5) / (nearest.bits + 1)
            : (integer(total, 10e12, 1e6) * 0.625) / 1e9,
      };
  const date =
    typeof info.createdAt === "string" ? info.createdAt.slice(0, 10) : "";
  const repoCreated =
    /^20\d\d-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date)
      ? date
      : undefined;
  return {
    repo,
    name: repo,
    configRepo: repo,
    variants,
    architecture: c.architectures[0],
    ...size,
    repoCreated,
    layers: integer(c.num_hidden_layers, 1024),
    context: integer(c.max_position_embeddings, 16_777_216, 4096),
    kvHeads,
    headDim,
  };
}

async function json(response: Response) {
  const limit = 2_000_000;
  if (
    !response.ok ||
    response.redirected ||
    !response.body ||
    Number(response.headers.get("content-length")) > limit
  ) {
    await response.body?.cancel();
    throw new HubError("network");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "",
    bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new HubError("network");
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode()) as unknown;
}

/** Explicit network action. The only runtime dependencies are standard Web APIs. */
export async function fetchModel(
  input: string,
  request: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<HubModel> {
  const repo = parseRepo(input);
  if (!repo) throw new HubError("invalid");
  const timeout = AbortSignal.timeout(20000);
  const options: RequestInit = {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  };
  const read = (path: string) => request(origin + path, options).then(json);
  const metadata = (id: string) => read(`/api/models/${id}?blobs=true`);
  try {
    const data = await metadata(repo);
    const { info, files } = inspect(repo, data);
    let configRepo = repo;
    if (!files.some((f) => f.rfilename === "config.json")) {
      const base = record(info.cardData).base_model;
      const id = Array.isArray(base) && base.length === 1 ? base[0] : base;
      const gguf =
        readVariants(repo, files).length ||
        (record(info.gguf).total &&
          files.some(
            (f) =>
              typeof f.rfilename === "string" && /\.gguf$/i.test(f.rfilename),
          ));
      requireData(
        typeof id === "string" && parseRepo(id) === id && id !== repo && gguf,
      );
      const linked = inspect(id, await metadata(id));
      requireData(linked.files.some((f) => f.rfilename === "config.json"));
      configRepo = id;
    }
    const config = await read(`/${configRepo}/raw/main/config.json`);
    return { ...parseModel(repo, data, config), configRepo };
  } catch (error) {
    if (error instanceof HubError) throw error;
    throw new HubError("network");
  }
}
