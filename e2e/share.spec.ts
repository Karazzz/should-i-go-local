import { test, expect } from "@playwright/test";
test("share a report, download artwork, fork and reset", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  const share = page.locator("#reset + #shareBuild");
  await expect(share).toBeDisabled({ timeout: 1000 });
  await expect(share).toHaveCSS("box-shadow", "none", { timeout: 500 });
  await expect(share).toHaveCSS("background-color", "rgb(230, 233, 232)");
  await page.locator("#list button").first().click();
  await page.getByRole("button", { name: /^Qwen3 4B Qwen ·/ }).click();
  await expect(share).toBeDisabled();
  await page.locator("#reveal").click();
  await expect(share).toBeEnabled();
  await share.hover();
  await expect(share).toHaveCSS("box-shadow", "none");
  await expect(page.locator("#shareReport")).toHaveCSS("box-shadow", "none");
  await expect(page.locator("#performance")).not.toContainText(
    "Check my real context usage",
  );
  await expect(page.locator("#shareReport")).toHaveAccessibleName(
    "Share build",
  );
  await page.getByRole("button", { name: "2 users", exact: true }).click();
  await page.locator("#shareReport").click({ timeout: 2000 });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Save PNG" })).toBeVisible({
    timeout: 1000,
  });
  await expect(dialog.locator("textarea")).not.toBeVisible();
  await dialog.getByRole("button", { name: "Copy link", exact: true }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain("#build=");
  await dialog.getByRole("button", { name: "README badge" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    `](${link})`,
  );
  for (const format of ["PNG", "SVG"]) {
    if (format === "SVG") await dialog.locator("summary").click();
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      dialog
        .getByRole("button", { name: `Save ${format}`, exact: true })
        .click(),
    ]);
    expect(file.suggestedFilename()).toBe(
      `local-ai-rig.${format.toLowerCase()}`,
    );
    expect(await file.failure()).toBeNull();
  }
  await page.goto(link);
  await expect(
    page.getByRole("button", { name: "2 users", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Fork this build" }).click();
  await expect(page.locator(".board.installed")).toHaveCount(1);
  expect(page.url()).not.toContain("#build");
  await page.locator("#reset").click();
  await expect(share).toBeDisabled();
  await expect(page.locator(".board.installed")).toHaveCount(0);
});
test("model-only link and bad fragments remain editable on a phone", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/?model=Qwen/Qwen3-4B");
  await expect(
    page.locator("#modelGrid button[aria-pressed=true]"),
  ).toContainText("Qwen3 4B", { timeout: 1500 });
  await page.locator("#list button").first().click();
  await expect(page.locator("#reveal")).toBeEnabled();
  await expect(page.locator("#shareBuild")).toBeDisabled();
  await page.locator("#reveal").click();
  await page.locator("#shareBuild").click();
  await page.locator("dialog summary").click();
  await page.getByRole("button", { name: "Model badge" }).click();
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toContain("?model=Qwen/Qwen3-4B");
  expect(code).not.toContain("#build");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.goto("/#build=broken");
  await expect(page.locator("#linkError")).toBeVisible();
  await page.locator("#list button").first().click();
});
