import { test, expect } from "@playwright/test";
test("the calculator and nested reports load the same favicon", async ({
  page,
}) => {
  const icons = new Set<string>();
  for (const path of ["/", "/reports/", "/reports/Qwen/Qwen3-4B/"]) {
    await page.goto(path);
    const link = page.locator('link[rel~="icon"]');
    await expect(link).toHaveCount(1, { timeout: 1000 });
    icons.add(
      await link.evaluate(async (el: HTMLLinkElement) => {
        const image = new Image();
        image.src = el.href;
        await image.decode();
        return image.src;
      }),
    );
  }
  expect(icons.size).toBe(1);
});

test("quick reference keeps direct links and filters compatible GPUs", async ({
  page,
}) => {
  await page.goto("/reports/Qwen/Qwen3-4B/");
  await expect(
    page.getByRole("button", { name: /Qwen3 4B/ }).first(),
  ).toHaveAttribute("aria-expanded", "true", { timeout: 1500 });
  await page.getByRole("searchbox", { name: "Filter GPUs" }).fill("RTX 3090");
  await expect(page.locator("tbody tr:visible").first()).toContainText(
    "RTX 3090",
  );
  await expect(page.locator("body")).not.toContainText(
    /Does not fit|Test my build/,
  );
  await page.getByRole("button", { name: "简中" }).click();
  await expect(page.locator("thead")).toContainText("显存");
  await page.getByRole("link", { name: /回到/ }).click();
  await expect(page.locator("h1")).toHaveText("我该本地部署吗？");
});
test("quick reference follows the calculator language, searches models and filters providers on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/");
  await page.locator("#lang").click();
  const link = page.locator("#reset + a");
  await expect(link).toContainText("快捷查阅", { timeout: 1000 });
  await page.goto(new URL((await link.getAttribute("href"))!, page.url()).href);
  await expect(page.locator("h1")).toHaveText("快捷查阅");
  await page.getByRole("button", { name: "Google", exact: true }).click();
  await expect(page.getByRole("button", { name: /Qwen3 4B/ })).toHaveCount(0);
  await page.getByRole("button", { name: "全部", exact: true }).click();
  await page.getByRole("searchbox", { name: "搜索模型" }).fill("Qwen3 4B");
  await page
    .getByRole("button", { name: /Qwen3 4B/ })
    .first()
    .click();
  await expect(page.locator("tbody")).toContainText("RTX 3090");
  expect(
    await page
      .locator(".gpuResults")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
test("a deep link retains the target through a partially populated build", async ({
  page,
}) => {
  await page.goto("/?model=Qwen/Qwen3-32B");
  const card = page.locator("#list button").first();
  await card.click();
  await expect(page.locator("#reveal")).toBeEnabled({ timeout: 1000 });
  await page.locator("#reveal").click();
  await expect(page.locator("#rating")).toContainText("No");
  await expect(page.locator(".upgrade")).toHaveCount(0);
  await expect(page.locator(".hub-launch code")).toHaveCount(0);
  await card.click();
  await expect(page.locator("#reveal")).toBeEnabled({ timeout: 1200 });
  await page.locator("#reveal").click();
  await expect(page.locator("#performance")).toContainText("Qwen3 32B");
});

test("model import mirrors the custom hardware action below its scrolling list", async ({
  page,
}) => {
  await page.goto("/");
  const custom = page.locator("#custom");
  const add = page.locator("#modelGrid + #importModel");
  await expect(add).toBeVisible({ timeout: 1000 });
  for (const key of [
    "backgroundColor",
    "color",
    "borderRadius",
    "marginTop",
    "fontSize",
    "padding",
  ] as const) {
    expect(await add.evaluate((e, k) => getComputedStyle(e)[k], key)).toBe(
      await custom.evaluate((e, k) => getComputedStyle(e)[k], key),
    );
  }
  await add.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("input").fill("https://invalid.example/model");
  await expect(
    dialog.getByRole("button", { name: "Confirm import" }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
});

test("multi-user launch uses a local server", async ({ page }) => {
  await page.goto("/?model=Qwen/Qwen3-8B");
  await page.locator("#list button").first().click();
  await page.locator("#reveal").click();
  await page.getByRole("button", { name: "2 users", exact: true }).click();
  await expect(page.locator("body")).not.toContainText(
    /Model picks & GPU planner|Run locally|Benchmarks|Next step|Upgrade your build/,
  );
  await expect(page.locator("#performance")).toContainText("Qwen3 8B");
  await expect(
    page.getByRole("button", { name: "2 users", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const run = page.getByRole("region", { name: "Run it now" });
  await expect(run).toContainText("llama-server --host 127.0.0.1 -np 2", {
    timeout: 1000,
  });
  await expect(run).not.toContainText("ollama run");
});
test("Run it now offers a desktop guide with visible terminal commands", async ({
  page,
}) => {
  await page.goto("/?model=Qwen/Qwen3-8B");
  await page.locator("#list button").first().click();
  await page.locator("#reveal").click();
  const run = page.getByRole("region", { name: "Run it now" });
  await expect(run).toBeVisible({ timeout: 1000 });
  await expect(run.getByRole("link", { name: /LM Studio/ })).toHaveAttribute(
    "href",
    "https://lmstudio.ai/download",
  );
  await expect(run).toContainText("Qwen3 8B");
  await expect(run.locator("summary")).toHaveCount(0);
  const heading = (el: Element) => getComputedStyle(el).font;
  expect(await run.locator("#launchTitle").evaluate(heading)).toBe(
    await page
      .locator(".recommendations .optionRow:last-child > b")
      .evaluate(heading),
  );
  await expect(run.getByRole("link", { name: /Ollama/ })).toHaveAttribute(
    "href",
    "https://ollama.com/download",
  );
  await expect(
    run.getByText("ollama run qwen3:8b", { exact: true }),
  ).toBeVisible();
});
test("case detection offers manual CPU selection and never guesses a model from threads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route("**/api/detect", (route) => route.fulfill({ status: 404 }));
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  const tower = page.locator(".tower");
  await expect(tower.getByRole("button", { name: "Detect CPU" })).toBeVisible({
    timeout: 1000,
  });
  await tower.getByRole("button", { name: "Detect CPU" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("[role=status]")).toHaveText("Choose manually", {
    timeout: 1000,
  });
  await dialog.getByRole("button", { name: "Choose manually" }).click();
  await expect(page.locator("#segment")).toHaveAccessibleName("CPU category");
  await expect(page.locator(".cpuChip")).toHaveCount(0);
  await tower.getByRole("button", { name: "Detect GPU" }).click();
  await expect(dialog.locator("[role=status]")).toHaveText("Choose manually");
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
test("local preview offers detected hardware before adding it", async ({
  page,
}) => {
  await page.route("**/api/detect", (route) =>
    route.fulfill({
      json: {
        cpu: "AMD Ryzen 9 4900HS with Radeon Graphics",
        ram: 15,
        threads: 16,
        gpus: [
          { name: "NVIDIA GeForce RTX 2060 with Max-Q Design", vram: 6 },
          { name: "AMD Radeon(TM) Graphics", vram: 1 },
        ],
      },
    }),
  );
  await page.goto("/");
  for (const [type, model] of [
    ["CPU", "AMD Ryzen 9 4900HS"],
    ["GPU", "RTX 2060 Max-Q 6GB"],
  ]) {
    await page.getByRole("button", { name: "Detect " + type }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(model, { timeout: 1500 });
    await expect(dialog).toHaveAccessibleName("Please confirm your " + type, {
      timeout: 1000,
    });
    await expect(dialog.locator("[role=status]")).toHaveText(model);
    await expect(page.locator("#parts")).not.toContainText(model);
    await dialog.getByRole("button", { name: model, exact: true }).click();
    await expect(page.locator("#parts")).toContainText(model);
  }
  await expect(page.locator("input[name=ram]")).toHaveValue("15");
  await expect(page.locator(".board.installed")).toHaveCount(1);
});
test("closing a pending hardware scan cannot put a CPU into the GPU dialog", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/api/detect", async (route) => {
    await gate;
    await route.fulfill({
      json: {
        cpu: "AMD Ryzen 9 4900HS",
        ram: 15,
        gpus: [{ name: "NVIDIA GeForce RTX 4090", vram: 24 }],
      },
    });
  });
  await page.goto("/");
  const gpu = page.getByRole("button", { name: "Detect GPU" });
  await page.getByRole("button", { name: "Detect CPU" }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  try {
    await expect(gpu).toBeDisabled({ timeout: 500 });
  } finally {
    release();
  }
  await gpu.click();
  await expect(page.getByRole("dialog").locator("[role=status]")).toHaveText(
    "RTX 4090",
  );
});
test("unlisted CPU offers manual selection even if its RAM is known", async ({
  page,
}) => {
  const scan = { cpu: "Example CPU", ram: 32, threads: 12, gpus: [] };
  await page.goto("/#detect=" + encodeURIComponent(JSON.stringify(scan)));
  await expect(page.locator("#parts")).toContainText("Example CPU");
  await expect(page.locator(".specLine")).not.toContainText("undefined");
  await page
    .getByRole("button", { name: "Detect CPU" })
    .click({ timeout: 1200 });
  await expect(page.getByRole("dialog").locator("[role=status]")).toHaveText(
    "Choose manually",
    { timeout: 1000 },
  );
  expect(new URL(page.url()).hash).toBe("");
});
test("confirming an existing laptop CPU fills missing RAM without adding a second CPU", async ({
  page,
}) => {
  await page.route("**/api/detect", (route) =>
    route.fulfill({
      json: {
        cpu: "AMD Ryzen 9 4900HS with Radeon Graphics",
        ram: 15,
        gpus: [],
      },
    }),
  );
  await page.goto("/?model=Qwen/Qwen3-4B&lang=zh");
  await page.locator(".library .tabs").getByText("CPU").click();
  await page.locator("#search").fill("4900HS");
  await page.locator("#list button").click();
  await expect(page.locator("#reveal")).toBeDisabled({ timeout: 1000 });
  await expect(page.locator(".specLine")).toContainText("请填写内存容量");
  await page.getByRole("button", { name: "检测 CPU" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("请确认你的 CPU");
  await expect(dialog.locator("[role=status]")).toHaveText(
    "AMD Ryzen 9 4900HS",
  );
  await dialog.getByRole("button", { name: "AMD Ryzen 9 4900HS" }).click();
  await expect(page.locator("input[name=ram]")).toHaveValue("15");
  await expect(page.locator("#reveal")).toBeEnabled();
});
test("unknown model links require confirmation; detection stays optional", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("https://huggingface.co/")) calls.push(r.url());
  });
  await page.goto("/?model=Example/Unknown-8B");
  await expect(page.getByRole("dialog").locator("input")).toHaveValue(
    "Example/Unknown-8B",
    { timeout: 1000 },
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Detect GPU" }).click();
  await expect(page.locator(".detect [role=status]")).toBeVisible();
  expect(calls).toEqual([]);
});

test("confirmed public imports label estimated weights and keep repository dates separate", async ({
  page,
}) => {
  const id = "Example/Dense-4B";
  await page.route("https://huggingface.co/**", (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: route.request().url().includes("/api/models/")
        ? {
            id,
            private: false,
            gated: false,
            pipeline_tag: "text-generation",
            createdAt: "2025-04-29T01:00:00Z",
            siblings: [{ rfilename: "config.json" }],
            safetensors: { total: 4000000000 },
          }
        : {
            architectures: ["ExampleForCausalLM"],
            num_hidden_layers: 32,
            hidden_size: 4096,
            max_position_embeddings: 32768,
            num_key_value_heads: 8,
            num_attention_heads: 32,
          },
    }),
  );
  await page.goto(`/?model=${id}`);
  await page.getByRole("button", { name: "Confirm import" }).click();
  const item = page.locator("#modelGrid button[aria-pressed=true]");
  await expect(item).toContainText("Release unverified");
  await expect(item).toContainText("Est. Q4: 2.5 GB");
  await page.locator("#list button").first().click();
  await page.locator("#reveal").click();
  await expect(page.locator("#performance")).toContainText(id);
  const run = page.getByRole("region", { name: "Deployment guide" });
  await expect(run).toContainText("GGUF");
  await expect(run.locator("code")).toHaveCount(0);
});
test("Engram, 1M and manual setup remain readable on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/?model=deepseek-ai/DeepSeek-V4.1-Flash-1214");
  await page.locator("#list button").first().click();
  await page.locator("#reveal").click();
  await expect(
    page.getByRole("group", { name: "Deployment", exact: true }),
  ).toContainText("Engram");
  await expect(page.locator(".memoryPlot")).toHaveCount(2);
  await expect(page.locator(".memoryPlot").first()).toContainText("Q8");
  await expect(page.locator(".memoryPlot").last()).toContainText("1M");
  await expect(page.locator("#performance")).not.toContainText("1024K");
  await expect(page.locator(".hub-launch code")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
