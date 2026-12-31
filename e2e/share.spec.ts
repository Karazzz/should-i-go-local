import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("share a report, download artwork, fork and reset", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  const share = page.locator("#reset + .quickLink + #shareBuild");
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
  await expect(dialog.locator(".shareStudio button")).toHaveText(
    ["Save PNG", "Copy HTML"],
    { timeout: 1000 },
  );
  await expect(dialog).not.toContainText(
    /More options|Local links only|Shares hardware/,
  );
  await dialog.getByRole("button", { name: "Copy HTML" }).click();
  await expect(dialog.getByRole("status")).toBeVisible();
  const html = await page.evaluate(() => navigator.clipboard.readText());
  expect(html).not.toMatch(/localhost|127\.0\.0\.1|#build=/);
  const preview = await context.newPage();
  await preview.setContent(html);
  const table = preview.getByRole("table");
  await expect(table).toBeVisible();
  await expect(table).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  // GitHub strips inline styles from pasted HTML.
  await preview.locator("[style]").evaluateAll((nodes) => {
    for (const node of nodes) node.removeAttribute("style");
  });
  await expect(table.getByRole("link")).toHaveAttribute(
    "href",
    "https://github.com/Karazzz/should-i-go-local",
  );
  await expect(table.getByRole("cell", { name: /Qwen3 4B/ })).toBeVisible();
  await expect(table.getByRole("cell", { name: /2 users/ })).toBeVisible();
  await preview.close();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: "Save PNG" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("local-ai-rig.png");
  const png = await readFile(await file.path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  // Old shared links should still open even though new cards are standalone.
  const snapshot = {
    v: 1,
    slots: [null, null, "RTX 4090", null],
    users: 2,
    repo: "Qwen/Qwen3-4B",
    deployment: "single",
  };
  await page.goto(
    "/#build=" + Buffer.from(JSON.stringify(snapshot)).toString("base64url"),
  );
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
  await page.goto("/?lang=zh&model=Qwen/Qwen3-4B");
  await expect(
    page.locator("#modelGrid button[aria-pressed=true]"),
  ).toContainText("Qwen3 4B", { timeout: 1500 });
  await page.locator("#list button").first().click();
  await expect(page.locator("#reveal")).toBeEnabled();
  await expect(page.locator("#shareBuild")).toBeDisabled();
  await page.locator("#reveal").click();
  await page.locator("#shareBuild").click();
  await page
    .getByRole("button", { name: "复制 HTML" })
    .click({ timeout: 2000 });
  await expect(page.getByRole("dialog").getByRole("status")).toBeVisible();
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toContain("<table");
  expect(code).toContain("Qwen3 4B");
  expect(code).toContain("每人");
  expect(code).not.toMatch(/#build=|[?&]model=|lang=zh/);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.goto("/#build=broken");
  await expect(page.locator("#linkError")).toBeVisible();
  await page.locator("#list button").first().click();
});
