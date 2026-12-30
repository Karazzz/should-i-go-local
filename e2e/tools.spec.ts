import { test, expect } from "@playwright/test";
test("model report badge and calculator link resolve under static hosting", async ({
  page,
}) => {
  await page.goto("/reports/Qwen/Qwen3-4B/");
  await page.getByRole("searchbox").fill("RTX 3090");
  await expect(page.locator("tbody tr:visible").first()).toContainText(
    "RTX 3090",
  );
  await expect(page.locator('img[src="badge.svg"]')).toBeVisible({
    timeout: 1000,
  });
  await page.getByRole("link", { name: /Test my build/ }).click();
  await expect(
    page.locator("#modelGrid button[aria-pressed=true]"),
  ).toContainText("Qwen3 4B");
});
test("a deep link retains the target through a partially populated build", async ({
  page,
}) => {
  await page.goto("/?model=Qwen/Qwen3-32B");
  const card = page.locator("#list button").first();
  await card.click();
  await expect(page.locator("#reveal")).toBeDisabled();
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

test("a suggested GPU plan carries the selected user count through to the report", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".advice summary").click({ timeout: 1000 });
  await page
    .getByRole("combobox", { name: "Users", exact: true })
    .selectOption("2");
  await page.locator(".advice-results button").first().click();
  await expect(page.locator("#shareBuild")).toBeDisabled();
  await page.locator("#reveal").click();
  await expect(
    page.getByRole("button", { name: "2 users", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator(".hub-launch summary").click();
  await expect(page.locator(".hub-command code").first()).toContainText(
    "llama-server",
  );
  await page.locator(".bench summary").click();
  await expect(page.locator(".bench input")).toBeVisible();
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
});
