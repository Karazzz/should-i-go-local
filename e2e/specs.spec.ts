import { expect, test } from "@playwright/test";

const gpu = "RTX PRO 6000 Blackwell Workstation Edition";
const cpu = "Intel Xeon Platinum 8480+";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.locator("#search").fill(gpu);
  await page.locator("#list button").click();
  await page.locator(".library .tabs").getByText("CPU").click();
  await page.locator("#search").fill(cpu);
  await page.locator("#list button").click();
});

test("installed parts show aligned specs and editable memory without expanding", async ({
  page,
}) => {
  const details = page.locator(".details");
  const graphics = details.locator(".specLine").filter({ hasText: gpu });
  const processor = details.locator(".specLine").filter({ hasText: cpu });
  await expect(graphics.getByText("Gen 5")).toBeVisible();
  await expect(graphics).toContainText(
    /PCIe width.*×16.*GPU link.*Link bandwidth/,
  );
  await expect(processor).toContainText(/PCIe lanes.*×80.*AVX-512.*Yes/);
  await expect(details).not.toContainText(/Hardware specifications|Per CPU:/);
  await expect(
    details.getByRole("button", { name: /More specifications/ }),
  ).toHaveCount(0);
  for (const [label, value] of [
    ["GB", "128"],
    ["MT/s", "4400"],
    ["Channels", "4"],
  ]) {
    const input = processor.getByLabel(`CPU 1 ${label}`);
    await input.fill(value);
    await expect(input).toHaveValue(value);
  }
  for (const width of [1280, 800, 320]) {
    await page.setViewportSize({ width, height: 800 });
    // Focusing a memory input can scroll the page between two boundingBox calls.
    const values = await graphics.getByText(/^(96 GB|Gen 5)$/).evaluateAll(
      (nodes) =>
        nodes.map((node) => {
          const { x, top, bottom } = node.getBoundingClientRect();
          return { text: node.textContent, x, top, bottom };
        }),
    );
    expect(values.map((value) => value.text)).toEqual(["96 GB", "Gen 5"]);
    const [memory, pcie] = values;
    expect(pcie.x).toBeCloseTo(memory.x);
    expect(pcie.top).toBeGreaterThan(memory.bottom);
    expect(
      await details.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
});

test("Chinese marketplace links search each part and explain asking prices at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const details = page.locator(".details");
  await expect(details.getByRole("link", { name: /eBay/ })).toHaveCount(2);
  await page.locator("#lang").click();
  await expect(details).not.toContainText(/硬件参数|每颗 CPU 默认|eBay/);
  for (const name of [cpu, gpu]) {
    const part = details.locator(".specLine").filter({ hasText: name });
    const link = part.getByRole("link", { name: /闲鱼最新成交/ });
    await expect(link).toBeVisible();
    const url = new URL((await link.getAttribute("href"))!);
    expect(url.origin + url.pathname).toBe("https://www.goofish.com/search");
    expect(url.searchParams.get("q")).toBe(name);
    await part.getByRole("button", { name: /闲鱼/ }).click();
    await expect(part.getByRole("tooltip")).toContainText(
      /标价.*实际成交.*[Aa]pp/,
    );
    await page.keyboard.press("Escape");
  }
  expect(await details.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});
