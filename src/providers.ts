import { models } from "./setup/capacity";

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
export const publisher = (repo: string) => repo.split("/")[0];
export const brand = (id: string) => brands[id] ?? id;
export const providers = [
  ...new Set(models.map((m) => publisher(m.repo))),
].sort((a, b) => brand(a).localeCompare(brand(b), "en"));
