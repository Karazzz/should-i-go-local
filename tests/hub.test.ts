import { describe, expect, it, vi } from "vitest";
import { fetchModel, parseModel, parseRepo } from "../src/hub/import";

const repo = "Qwen/Qwen3-8B";
const info = {
  id: repo,
  private: false,
  gated: false,
  pipeline_tag: "text-generation",
  createdAt: "2025-04-29T01:00:00.000Z",
  siblings: [{ rfilename: "config.json" }],
  safetensors: { total: 8_000_000_000 },
};
const config = {
  architectures: ["Qwen3ForCausalLM"],
  hidden_size: 4096,
  num_hidden_layers: 36,
  max_position_embeddings: 40960,
  num_key_value_heads: 8,
  num_attention_heads: 32,
  head_dim: 128,
};
const gguf = {
  ...info,
  id: repo + "-GGUF",
  cardData: { base_model: repo },
  safetensors: undefined,
  siblings: [
    { rfilename: "Qwen3-8B-Q5_K_M.gguf", size: 5_900_000_000 },
    { rfilename: "Qwen3-8B-Q4_0.gguf", size: 4_800_000_000 },
    { rfilename: "mmproj-Q4_K_M.gguf", size: 400_000_000 },
    { rfilename: "Qwen3-8B-Q4_K_M.gguf", size: 5_027_783_488 },
  ],
};
const responses = (...data: unknown[]) =>
  vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) =>
    Response.json(data.shift()),
  );

describe("public HF model import", () => {
  it("keeps LoRA adapters and CLIP projectors out of the model inventory", () => {
    const result = parseModel(
      repo,
      {
        ...info,
        siblings: [
          { rfilename: "a-lora-Q4_K_M.gguf", size: 1e8 },
          { rfilename: "clip-Q8_0.gguf", size: 2e8 },
          { rfilename: "model-Q4_K_M.gguf", size: 5e9 },
        ],
      },
      config,
    );
    expect(result.variants?.map((v) => v.file)).toEqual(["model-Q4_K_M.gguf"]);
  });
  it("accepts a measured Q3-only conversion without a parameter total", async () => {
    const request = responses(
      { ...gguf, siblings: [{ rfilename: "model-Q3_K_M.gguf", size: 4e9 }] },
      info,
      config,
    );
    const result = await fetchModel(gguf.id, request);
    expect(result.variants).toMatchObject([{ bits: 3, gb: 4 }]);
    expect(result.q4Source).toBe("estimate");
    expect(result.ggufFile).toBeUndefined();
  });
  it("uses complete quantizations only, with one preferred file per bit depth", () => {
    const result = parseModel(
      repo,
      {
        ...info,
        siblings: [
          ...gguf.siblings,
          { rfilename: "model-Q3_K_M-00001-of-00002.gguf", size: 2e9 },
          { rfilename: "eagle3-draft-Q8_0.gguf", size: 1e9 },
          { rfilename: "not-a-model-Q6_METADATA.gguf", size: 1e9 },
          { rfilename: "UD-IQ2_XXS/model-UD-IQ2_XXS.gguf", size: 3e9 },
          { rfilename: "model-Q8_0.gguf", size: 8e9 },
        ],
      },
      config,
    );
    expect(result.variants?.map((v) => [v.bits, v.gb])).toEqual([
      [2, 3],
      [4, 5.027783488],
      [5, 5.9],
      [8, 8],
    ]);
  });
  it("counts complete byte splits but never substitutes a missing part", () => {
    const siblings = [
      { rfilename: "model.Q4_K_M.gguf.part1of2", size: 3e9 },
      { rfilename: "model.Q4_K_M.gguf.part2of2", size: 1e9 },
      { rfilename: "model.Q8_0.gguf.part2of2", size: 4e9 },
    ];
    expect(
      parseModel(repo, { ...info, siblings }, config).variants?.map(
        (v) => v.gb,
      ),
    ).toEqual([4]);
  });
  it("accepts only a repo ID or its canonical model page", () => {
    expect(parseRepo(repo)).toBe(repo);
    expect(parseRepo("https://huggingface.co/meta-llama/Llama-3.1_8B/")).toBe(
      "meta-llama/Llama-3.1_8B",
    );
  });
  it("never sends a request for malformed or ambiguous links", async () => {
    const request = responses();
    for (const raw of [
      "",
      "a",
      "-x/y",
      "x/y.",
      "x/y.git",
      "x/.foo",
      "x/a--b",
      "x/a..b",
      "x/y\n",
      "x/y;",
      "x/y`cmd`",
      "x/y$(echo)",
      "x/%2e%2e",
      "x/y?token=1",
      "x/y#hash",
      "a/b/c",
      "x/" + "y".repeat(97),
      "https://huggingface.co.evil/x/y",
      "https://huggingface.co@evil.example/x/y",
      "https://foo@huggingface.co/x/y",
      "http://huggingface.co/x/y",
      "https://huggingface.co:443/x/y",
      "https://huggingface.co/x/z/../y",
      "https://huggingface.co/x\\y",
      "https://huggingface.co/spaces/foo/bar",
      "https://huggingface.co/api/models",
      "https://huggingface.co/x/y/tree/main",
    ]) {
      expect(parseRepo(raw), raw).toBeNull();
      await expect(fetchModel(raw, request)).rejects.toThrow();
    }
    expect(request).not.toHaveBeenCalled();
  });
  it("reads metadata and config without credentials, referrer or redirects", async () => {
    const request = responses(info, config);
    const model = await fetchModel("https://huggingface.co/" + repo, request);
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      `https://huggingface.co/api/models/${repo}?blobs=true`,
      `https://huggingface.co/${repo}/raw/main/config.json`,
    ]);
    for (const [, options] of request.mock.calls) {
      expect(options).toMatchObject({
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
    }
    expect(model).toMatchObject({
      repo,
      name: repo,
      layers: 36,
      context: 40960,
      kvHeads: 8,
      headDim: 128,
      weights: 5,
      q4Source: "estimate",
      repoCreated: "2025-04-29",
    });
    expect(model.release).toBeUndefined();
  });
  it("finds the preferred Q4 file and reads just one linked public base config", async () => {
    const request = responses(gguf, info, config);
    const model = await fetchModel(gguf.id, request);
    expect(model).toMatchObject({
      repo: gguf.id,
      q4Source: "gguf",
      ggufFile: "Qwen3-8B-Q4_K_M.gguf",
      weights: 5.027783488,
      configRepo: repo,
    });
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      `https://huggingface.co/api/models/${gguf.id}?blobs=true`,
      `https://huggingface.co/api/models/${repo}?blobs=true`,
      `https://huggingface.co/${repo}/raw/main/config.json`,
    ]);
  });
  it("labels Q4 as an estimate for a GGUF repo that only supplies Q8", async () => {
    const request = responses(
      {
        ...gguf,
        gguf: { total: 8_000_000_000 },
        cardData: { base_model: [repo] },
        siblings: [{ rfilename: "test-Q8_0.gguf", size: 8_500_000_000 }],
      },
      info,
      config,
    );
    const model = await fetchModel(gguf.id, request);
    expect(model).toMatchObject({
      q4Source: "estimate",
      weights: 5,
      configRepo: repo,
    });
    expect(model.ggufFile).toBeUndefined();
  });
  it("sums complete GGUF shards and ignores incomplete sets and unsafe filenames", () => {
    const siblings = [
      { rfilename: "Q4/foo-Q4_K_M-00002-of-00002.gguf", size: 1_000_000_000 },
      {
        rfilename: "Q4/foo-Q4_K_M-00001-of-00002.gguf",
        lfs: { size: 4_100_000_000 },
      },
    ];
    expect(parseModel(repo, { ...info, siblings }, config)).toMatchObject({
      weights: 5.1,
      ggufFile: siblings[1].rfilename,
      q4Source: "gguf",
    });
    expect(
      parseModel(
        repo,
        {
          ...info,
          siblings: [
            siblings[0],
            { rfilename: "$(rm)-Q4_K_M.gguf", size: 100_000_000 },
          ],
        },
        config,
      ),
    ).toMatchObject({ weights: 5, q4Source: "estimate" });
  });
  it("handles ordinary multi-head attention and explicit head dimension overrides", () => {
    expect(
      parseModel(repo, info, {
        ...config,
        num_key_value_heads: undefined,
        head_dim: undefined,
      }),
    ).toMatchObject({ kvHeads: 32, headDim: 128 });
    expect(parseModel(repo, info, { ...config, head_dim: 96 })).toMatchObject({
      headDim: 96,
    });
  });
  it("rejects unreadable or unsuitable repos before fetching a config", async () => {
    for (const overrides of [
      { private: true },
      { gated: "auto" },
      { disabled: true },
      { id: "other/model" },
      { pipeline_tag: "feature-extraction" },
      { siblings: [{ rfilename: "adapter_config.json" }] },
      { tags: ["peft", "text-generation"] },
    ]) {
      const request = responses({ ...info, ...overrides }, config);
      await expect(fetchModel(repo, request)).rejects.toThrow();
      expect(request).toHaveBeenCalledTimes(1);
    }
    const request = responses({
      ...gguf,
      cardData: { base_model: "https://evil.com/foo/model" },
    });
    await expect(fetchModel(gguf.id, request)).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
    const restricted = responses(gguf, { ...info, private: true }, config);
    await expect(fetchModel(gguf.id, restricted)).rejects.toThrow();
    expect(restricted).toHaveBeenCalledTimes(2);
  });
  it("rejects non-decoders, unsupported layouts, malformed numbers and missing size data", () => {
    for (const overrides of [
      { architectures: ["BertModel"] },
      { is_encoder_decoder: true },
      { vision_config: {} },
      { num_experts: 8 },
      { quantization_config: {} },
      { num_hidden_layers: 0 },
      { max_position_embeddings: 1e30 },
      { head_dim: "128" },
      { num_key_value_heads: 33 },
      { num_attention_heads: 0 },
      { num_hidden_layers: 2.1 },
    ])
      expect(() =>
        parseModel(repo, info, { ...config, ...overrides }),
      ).toThrow();
    expect(() =>
      parseModel(repo, { ...info, safetensors: undefined }, config),
    ).toThrow();
    expect(() =>
      parseModel(repo, { ...info, safetensors: { total: Infinity } }, config),
    ).toThrow();
  });
  it("rejects failed HTTP responses, oversized bodies and invalid JSON", async () => {
    for (const response of [
      Response.json(info, { status: 403 }),
      new Response("not json"),
      Response.json({ ...info, extra: "x".repeat(2_100_000) }),
    ]) {
      const request = vi
        .fn()
        .mockResolvedValueOnce(response)
        .mockResolvedValueOnce(Response.json(config));
      await expect(fetchModel(repo, request)).rejects.toThrow();
      expect(request).toHaveBeenCalledTimes(1);
    }
  });
});
