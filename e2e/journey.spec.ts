import { existsSync } from "node:fs";
import { test, expect } from "@playwright/test";
test("installed GPUs move to empty slots and swap with their prices and ownership", async ({
  page,
}) => {
  await page.goto("/");
  const boards = page.locator(".tower .board");
  const rows = page.locator("#parts .part");
  await page.locator("#search").fill("RTX 3090");
  await page.locator("#list button").first().click();
  await rows.nth(1).getByText("Buy").click();
  await page.locator(".editPrice").click();
  await page.locator("#actualPrice").fill("725");
  await page.locator("dialog button[type=submit]").click();

  await boards.first().dragTo(boards.nth(1));
  await expect(rows.nth(1)).toContainText("Empty", { timeout: 1000 });
  await expect(rows.nth(2)).toContainText("RTX 3090");
  await page.locator("#search").fill("RTX 4090");
  await page.locator("#list button").first().click();
  await rows.nth(2).dragTo(rows.nth(1).locator("span"));
  await expect(boards).toHaveText(["RTX 3090", "RTX 4090"]);
  await expect(rows.nth(1)).toContainText("$725");
  await expect(rows.nth(1).getByText("Buy")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(rows.nth(2).getByText("Owned")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".settings .costs")).toContainText("$725");
});

test("CPU slot zero can move and swap between the case and list without losing RAM", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#addCpu").click();
  await page.locator(".library .tabs").getByText("CPU").click();
  const cpus = page.locator("#list button");
  const sockets = page.locator(".tower .socket");
  const rows = page.locator("#parts .part");
  await cpus.first().click();
  await page.locator("input[name=ram]").fill("96");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await rows.first().dragTo(sockets.nth(1));
  await expect(rows.first()).toContainText("Empty", { timeout: 1000 });
  await expect(sockets.nth(1)).toHaveText("9950X");
  await cpus.nth(1).click();
  await sockets.first().dragTo(rows.nth(1));
  await expect(sockets).toHaveText(["9950X", "14900K"]);
  await expect(page.locator("input[name=ram]").first()).toHaveValue("96");
  await expect(page.locator("input[name=ram]").last()).toHaveValue("32");
});

test("slot dragging highlights only valid destinations and rejects cross-type drops", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#list button").first().click();
  await page.locator(".library .tabs").getByText("CPU").click();
  await page.locator("#list button").first().click();
  const board = page.locator(".tower .board").first();
  const socket = page.locator(".tower .socket");
  const before = await page.locator("#parts").innerText();
  await board.hover();
  await page.mouse.down();
  await socket.hover();
  await expect
    .soft(page.locator(".tower .board").last())
    .toHaveCSS("outline-style", "solid", { timeout: 1000 });
  await expect
    .soft(page.locator("#parts .part").last())
    .toHaveCSS("outline-style", "solid", { timeout: 1000 });
  await expect(socket).toHaveCSS("outline-style", "none");
  await page.mouse.up();
  await expect(page.locator(".tower .board").last()).toHaveCSS(
    "outline-style",
    "none",
  );
  await socket.dragTo(board);
  await board.dragTo(page.locator("#parts .part").first());
  expect(await page.locator("#parts").innerText()).toBe(before);
});

test("GPU clicks grow the case and refill a hole before adding slots", async ({
  page: p,
}) => {
  await p.goto("/");
  const card = p.locator("#list button").first();
  for (let i = 0; i < 5; i++) await card.click();
  await expect(p.locator(".board.installed")).toHaveCount(5, { timeout: 900 });
  await expect(p.locator(".longDog")).toBeVisible();
  await p.getByRole("button", { name: "Remove GPU 2", exact: true }).click();
  await p.locator("#search").fill("RTX 3090");
  await card.click();
  await expect(p.locator(".board")).toHaveCount(5);
  await expect(p.locator(".board").nth(1)).toHaveText("RTX 3090");
  for (let i = 6; i <= 8; i++) await card.click();
  await expect(p.locator("#parts .part").last()).toBeInViewport({
    ratio: 0.95,
    timeout: 600,
  });
  await expect(
    p.getByRole("status").filter({ hasText: /are you serious/i }),
  ).toBeVisible();
  await p.locator("#reset").click();
  await expect(p.locator(".dogSurprise")).toHaveCount(0);
});
test("on phones the case scrolls internally to the new GPU without moving the catalog", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 });
  await p.goto("/");
  const card = p.locator("#list button").first();
  for (let n = 0; n < 8; n++) await card.click();
  await expect(card).toBeInViewport({ ratio: 0.9 });
  const visible = await p
    .locator("#parts .part")
    .last()
    .evaluate((node) => {
      const list = node.parentElement!.getBoundingClientRect();
      const slot = node.getBoundingClientRect();
      return list.top <= slot.top && slot.bottom <= list.bottom + 1;
    });
  expect(visible).toBe(true);
  await p.locator("#addGpu").click();
  await expect(p.locator("#parts .part").last()).toBeInViewport({
    ratio: 0.95,
    timeout: 600,
  });
});
test("empty hardware disables every dated model, including after the last removal", async ({
  page: p,
}) => {
  await p.goto("/");
  const cards = p.locator("#modelGrid button");
  const count = await cards.count();
  expect(count).toBeGreaterThan(60);
  await expect(p.locator("#modelGrid button:enabled")).toHaveCount(0, {
    timeout: 600,
  });
  await expect(cards.locator("time[datetime]")).toHaveCount(count);
  const dates = await cards
    .locator("time")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("datetime")!));
  expect(dates).toEqual([...dates].sort().reverse());
  await p.locator("#addGpu").click();
  const qwen = cards.filter({ hasText: /^Qwen3 8B/ });
  await expect(qwen).toBeDisabled();
  await expect(qwen).toContainText(/Release.*2025-04/);
  await p.locator("#list button").first().click();
  await qwen.click();
  await p.locator("#parts .del").click();
  await expect(p.locator("#modelGrid button:enabled")).toHaveCount(0);
  await p.locator("#lang").click();
  await expect(qwen).toContainText(/发布.*2025-04/);
  await expect(p.locator("#reveal")).toBeDisabled();
});
test("the MI250 family is searchable, illustrated and split into logical devices", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#segment").selectOption("Server");
  await p.locator("#search").fill("mi250");
  await expect(p.locator("#list button")).toHaveCount(2);
  await expect(p.locator("#list img,#list .drawing")).toHaveCount(2, {
    timeout: 700,
  });
  await p.locator("#list button").filter({ hasText: "MI250X" }).click();
  await expect(p.locator(".specLine")).toContainText("2 × 64 GB");
  await expect(p.locator(".specLine")).toContainText("128 GB");
  await p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 8B/ })
    .click();
  await p.locator("#reveal").click();
  await expect(
    p.getByRole("button", { name: "Multi-GPU split", exact: true }),
  ).toBeEnabled();
});
test("the hardware library uses photos and discloses family images", async ({
  page: p,
}) => {
  await p.goto("/");
  const hasPhotos = existsSync("dist/hardware");
  for (const tab of ["GPU", "CPU"]) {
    await p.locator(".library .tabs").getByText(tab).click();
    const items = p.locator("#list button");
    const total = await items.count();
    await p.locator("#segment").selectOption("Laptop");
    const laptops = await items.count();
    expect(laptops).toBeGreaterThan(0);
    await expect(items.locator(".drawing")).toHaveCount(laptops);
    await expect(items.locator("img")).toHaveCount(0);
    await p.locator("#segment").selectOption("");
    const photos = hasPhotos ? total - laptops : 0;
    await expect(items.locator("img")).toHaveCount(photos);
    await expect(items.locator(".drawing")).toHaveCount(total - photos);
  }
  if (!hasPhotos) {
    await expect(p.locator("#list .familyImage")).toHaveCount(0);
    return;
  }
  await p.locator("#search").fill("EPYC 9654");
  await expect(p.locator("#list button").first()).toContainText("Family image");
  await p.locator("#lang").click();
  await expect(p.locator("#list button").first()).toContainText("系列图");
});
test("subtitle switches languages and the dog has no dialogue panel", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect
    .soft(p.locator(".intro p"))
    .toHaveText("Pick your hardware and a model to see how good it could run", {
      timeout: 500,
    });
  await p.locator("#lang").click();
  await expect
    .soft(p.locator(".intro p"))
    .toHaveText("选择你的硬件和模型，看看能跑咋样", { timeout: 500 });
  for (let n = 1; n <= 7; n++) {
    if (n > 2) await p.locator("#addGpu").click();
    await p.locator("#list button").first().click();
  }
  await expect(p.locator(".longDog > svg")).toBeVisible();
  await expect(p.locator(".longDog > svg text")).toHaveCount(0, {
    timeout: 500,
  });
});
test("on mobile the growing case leaves the step title legible and keeps the chosen model", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 });
  await p.goto("/");
  await p.locator("#lang").click();
  await p.locator("#list button").first().click();
  const selected = p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 8B/ });
  await selected.click();
  for (let i = 3; i <= 6; i++) await p.locator("#addGpu").click();
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  const readable = await p.locator("#setup h2").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(
      document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
    );
  });
  expect.soft(readable).toBe(true);
  await expect(selected).toHaveAttribute("aria-pressed", "true", {
    timeout: 1000,
  });
});
test("product links open the latest sold listings without changing manual pricing", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#search").fill("RTX 3090");
  await p.locator("#list button").first().click();
  await p.locator("#parts").getByText("Buy").click();
  await expect(p.locator("footer,#soldFile")).toHaveCount(0);
  await p.locator(".library .tabs").getByText("CPU").click();
  await p.locator("#search").fill("8480+");
  await p.locator("#list button").first().click();
  for (const name of ["RTX 3090", "Intel Xeon Platinum 8480+"]) {
    const spec = p.locator(".specLine").filter({ hasText: name });
    const link = spec.locator("a").filter({ hasText: /ebay/i });
    await expect(link).toBeVisible({ timeout: 1200 });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(spec.locator("a").first()).toContainText("Source");
    const tpu = spec.getByRole("link", { name: /TechPowerUp/ });
    await expect(tpu).toHaveAttribute(
      "href",
      /techpowerup\.com\/(gpu|cpu)-specs\//i,
      { timeout: 1000 },
    );
    await expect(tpu).toHaveAttribute("target", "_blank");
    const url = new URL((await link.getAttribute("href"))!);
    expect(url.hostname).toBe("www.ebay.com");
    expect(url.searchParams.get("_nkw")).toBe(name);
    expect(url.searchParams.get("LH_Sold")).toBe("1");
    expect(url.searchParams.get("LH_Complete")).toBe("1");
    expect(url.searchParams.get("_sop")).toBe("13");
  }
  await p.locator("#parts .del").first().click();
  await p.locator(".editPrice").click();
  await expect(p.locator("dialog")).not.toContainText(/ebay/i);
  await expect(p.locator("dialog input")).toHaveCount(1);
  await expect(p.locator("dialog form button")).toHaveCount(1);
  await expect(p.locator("#actualPrice")).toBeFocused();
  await p.locator("#actualPrice").fill("500");
  await p.locator("dialog button[type=submit]").click();
  await p.locator("#lang").click();
  await expect(p.locator(".settings .costs")).toContainText("¥3,750");
});
test("catalog search and category share a row with a persistent custom button below the list", async ({
  page: p,
}) => {
  await p.goto("/");
  for (const kind of ["GPU", "CPU"]) {
    await p.locator(".library .tabs").getByText(kind).click();
    for (const width of [1360, 375, 320]) {
      await p.setViewportSize({ width, height: 840 });
      const [search, filter, list, custom] = await Promise.all(
        ["#search", "#segment", "#list", "#custom"].map((id) =>
          p.locator(id).boundingBox(),
        ),
      );
      expect(filter!.y).toBeCloseTo(search!.y, 0);
      expect(filter!.x).toBeGreaterThan(search!.x + search!.width);
      expect(custom!.y).toBeGreaterThanOrEqual(list!.y + list!.height);
      expect(filter!.x + filter!.width).toBeLessThanOrEqual(width);
    }
  }
  await p.locator("#segment").selectOption("Server");
  await expect(p.locator("#list")).toContainText("EPYC");
  await expect(p.locator("#list")).not.toContainText("Threadripper");
  await p.locator("#search").fill("Xeon");
  await expect(p.locator("#list")).toContainText("Xeon Platinum");
  await p.locator("#segment").selectOption("Workstation");
  await expect(p.locator("#list")).toContainText("Xeon w9");
  await expect(p.locator("#list")).not.toContainText("Xeon Platinum");
  await p.locator("#search").clear();
  await expect(p.locator("#list")).toContainText("Threadripper");
  await p.locator("#segment").selectOption("Desktop");
  await expect(p.locator("#list")).toContainText("9950X");
  await expect(p.locator("#list")).not.toContainText("Xeon");
});
test("custom CPU and GPU have a clickable ownership row, CPU needs AVX2", async ({
  page: p,
}) => {
  await p.goto("/");
  for (const k of ["GPU", "CPU"]) {
    await p.locator(".library .tabs").getByText(k).click();
    await p.locator("#custom").click();
    const check = p.locator("input[name=owned]");
    await expect(check).toBeChecked();
    await p
      .locator("dialog label")
      .filter({ has: check })
      .click({ position: { x: 65, y: 22 } });
    await expect(check).not.toBeChecked();
    for (const [name, value] of Object.entries({
      name: `My ${k}`,
      wattsInput: "125",
      actualPrice: "200",
      ...(k === "CPU" ? { cores: "8", threads: "16" } : { vramInput: "16" }),
    }))
      await p.locator(`dialog [name=${name}]`).fill(value);
    if (k === "CPU") {
      await p.locator("dialog button[type=submit]").click();
      await expect(p.locator("dialog")).toBeVisible();
      await p.getByText("Supports AVX2", { exact: true }).click();
    }
    await p.locator("dialog button[type=submit]").click();
    await expect(p.locator("dialog")).toHaveCount(0);
    const ref = p
      .locator(".component")
      .filter({ hasText: `My ${k}` })
      .getByRole("link", { name: /TechPowerUp/ });
    await expect(ref).toContainText(/search/i, { timeout: 700 });
    expect(
      decodeURIComponent(
        (await ref.getAttribute("href"))!.replaceAll("+", " "),
      ),
    ).toContain(`My ${k}`);
  }
  await expect(p.locator(".settings .costs")).toContainText("$400");
});
test("deployment and concurrent users recalculate the three gauges and verdict", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#search").fill("RTX 3090");
  await p.locator("#list button").first().click();
  await p.locator(".library .tabs").getByText("CPU").click();
  await p.locator("#list button").first().click();
  await p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 8B/ })
    .click();
  await p.locator("#reveal").click();
  const report = p.locator("#performance");
  const button = (name: string) =>
    report.getByRole("button", { name, exact: true });
  await expect(button("Single GPU")).toHaveAttribute("aria-pressed", "true", {
    timeout: 1000,
  });
  await expect(button("Multi-GPU split")).toBeDisabled();
  await expect(button("Expert offload")).toBeDisabled();
  await expect(report.locator(".gauge.good")).toHaveCount(3);
  await expect(p.locator("#rating")).toHaveText("Yes 😎");
  await button("2 users").click();
  await expect(p.locator("#rating")).toHaveText("Maybe 🤔");
  await expect(report.locator(".gauge.good")).toHaveCount(2);
  await button("CPU only").click();
  await expect(p.locator("#rating")).toHaveText("No 😢");
  await expect(
    report.locator(".recommendation").filter({ hasText: "vLLM" }),
  ).toHaveAttribute("data-recommended", "false");
  await button("1 user").click();
  await expect(p.locator("#rating")).toHaveText("Maybe 🤔");
  await button("RAM offload").click();
  await expect(button("RAM offload")).toHaveAttribute("aria-pressed", "true");
  await button("Single GPU").click();
  await expect(p.locator("#rating")).toHaveText("Yes 😎");
  await button("8 users").click();
  await expect(
    report.locator(".recommendation").filter({ hasText: "vLLM" }),
  ).toHaveAttribute("data-recommended", "false");
  await expect(
    report.locator(".recommendation").filter({ hasText: "Coding" }),
  ).toHaveAttribute("data-recommended", "false");
  await p.locator("#lang").click();
  await expect(button("8 人")).toHaveAttribute("aria-pressed", "true");
  await expect(p.locator("#rating")).toHaveText("Maybe 🤔");
  await button("1 人").click();
  await expect(p.locator("#rating")).toHaveText("Yes 😎");
  await p.locator("#parts .del").last().click();
  await expect(button("纯 CPU")).toHaveAttribute("aria-pressed", "true");
  await expect(button("单卡推理")).toBeDisabled();
});
test("split mode can give Yes, and an undersized single GPU can return to split", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#search").fill("RTX 3090");
  for (let i = 0; i < 2; i++) await p.locator("#list button").first().click();
  const select = (name: RegExp) =>
    p.locator("#modelGrid button").filter({ hasText: name }).click();
  await select(/^Qwen3 8B/);
  await p.locator("#reveal").click();
  const report = p.locator("#performance");
  const split = report.getByRole("button", {
    name: "Multi-GPU split",
    exact: true,
  });
  await split.click();
  await expect(report.locator(".gauge.good")).toHaveCount(3);
  await expect(p.locator("#rating")).toHaveText("Yes 😎");
  await select(/^Llama 3.3 70B/);
  await report.getByRole("button", { name: "Single GPU", exact: true }).click();
  await expect(p.locator("#rating")).toHaveText("No 😢");
  await expect(report).toContainText("GB more");
  await expect(report.locator(".gauge strong").last()).toHaveText("—");
  await split.click();
  await expect(report.locator(".gauge strong").last()).toContainText("tok/s");
  await expect(report).not.toContainText("GB more");
});
test("automatic quantization and all recommendation options remain visible as fit changes", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#search").fill("RTX 3090");
  await p.locator("#list button").first().click();
  await p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 8B/ })
    .click();
  await p.locator("#reveal").click();
  await expect(p.locator("#rating")).toContainText("Yes");
  await expect(p.locator("#performance select")).toHaveCount(0);
  await expect(p.locator(".gauge strong").first()).toHaveText("Q4");
  await p.locator(".gauge .help").first().focus();
  await p.evaluate(async () => {
    // The trigger can be offscreen during the smooth scroll to the report.
    window.scrollTo({ top: 0, behavior: "instant" });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    document
      .querySelector(".gauge")!
      .scrollIntoView({ block: "center", behavior: "instant" });
    await new Promise(requestAnimationFrame);
  });
  await expect(p.getByRole("tooltip")).toContainText("Q2");
  await p.keyboard.press("Escape");
  const options = p.locator("#performance .recommendation");
  const option = (name: string) => options.filter({ hasText: name });
  const controls = p.locator("#performance").getByRole("button");
  await expect(controls.filter({ hasText: "Single GPU" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(controls.filter({ hasText: "CPU only" })).toBeDisabled();
  await expect(controls.filter({ hasText: "Expert offload" })).toBeDisabled();
  await expect(controls.filter({ hasText: "8 users" })).toBeEnabled();
  for (const name of [
    "llama.cpp",
    "vLLM",
    "Roleplay",
    "Translation",
    "Coding",
    "Code review",
  ]) {
    await expect(option(name)).toHaveAttribute("data-recommended", "true");
  }
  for (const name of ["Strata", "Multi-document research"]) {
    await expect(option(name)).toHaveAttribute("data-recommended", "false");
  }
  for (const name of [
    "Ollama",
    "LM Studio",
    "KoboldCpp",
    "SGLang",
    "TensorRT-LLM",
  ]) {
    await expect(option(name).getByRole("link")).toHaveAttribute(
      "href",
      /^https:\/\//,
    );
    await expect(option(name)).toHaveAttribute("data-recommended", "true");
  }
  const count = await options.count();
  await p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 32B/ })
    .click();
  await expect(options).toHaveCount(count);
  await expect(option("Roleplay")).toHaveAttribute("data-recommended", "true");
  await expect(option("Coding")).toHaveAttribute("data-recommended", "false");
  await expect(option("SGLang")).toHaveAttribute("data-recommended", "false");
  await expect(option("TensorRT-LLM")).toHaveAttribute(
    "data-recommended",
    "false",
  );
  await option("Coding").getByRole("button").focus();
  await expect(p.getByRole("tooltip")).toContainText("25 tok/s");
  await p.locator("#lang").click();
  await expect(options).toHaveCount(count);
  await expect(option("代码审查")).toHaveAttribute("data-recommended", "false");
});
test("CPU report explains software and places upgrades after use cases in both languages", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator(".library .tabs").getByText("CPU").click();
  await p.locator("#list button").first().click();
  await p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 4B Instruct/ })
    .click();
  await p.locator("#reveal").click();
  const panel = p.locator("#performance");
  await expect
    .soft(panel)
    .not.toContainText(
      /Task suggestions estimate|Planning estimate at 4K|Low confidence:/,
      { timeout: 500 },
    );
  const software = panel.getByRole("list", { name: "Software Recommended" });
  const help = panel.locator(".recommendations .optionRow > b .help");
  await expect(help).toBeVisible({ timeout: 1000 });
  await help.focus();
  await expect(p.getByRole("tooltip")).toContainText(/load the model.*chat/i);
  for (const name of [
    "Ollama",
    "LM Studio",
    "KoboldCpp",
    "SGLang",
    "TensorRT-LLM",
  ]) {
    const item = software.getByRole("listitem").filter({ hasText: name });
    await expect(item).toHaveAttribute(
      "data-recommended",
      String(!["SGLang", "TensorRT-LLM"].includes(name)),
      { timeout: 1000 },
    );
  }
  await p.locator("#lang").click();
  await expect(panel).not.toContainText(
    /场景推荐依据|按 4K 上下文和内存带宽估算|估算不确定性较高/,
  );
  await expect(
    panel.locator(".recommendations .optionRow:last-child"),
  ).toContainText("使用场景");
  await expect(panel.locator(".recommendations + :last-child")).toContainText(
    "立即运行",
  );
  await help.click();
  await expect(p.getByRole("tooltip")).toHaveText(
    "仅仅下载模型还不能使用它。你需要安装配套的软件来加载模型，并提供聊天界面。",
  );
  await panel
    .getByRole("listitem")
    .filter({ hasText: "LM Studio" })
    .getByRole("button")
    .focus();
  await expect(p.getByRole("tooltip")).toContainText("桌面");
});
test("Q2 shows a No verdict and greys out all options without hiding any", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#custom").click();
  for (const [name, value] of Object.entries({
    name: "Test 5G",
    wattsInput: "85",
    vramInput: "5",
    bandwidth: "500",
  }))
    await p.locator(`dialog [name=${name}]`).fill(value);
  await p.locator("dialog button[type=submit]").click();
  await p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 8B/ })
    .click();
  await p.locator("#reveal").click();
  await expect(p.locator("#rating")).toHaveText("No 😢");
  await expect(p.locator(".gauge strong").first()).toHaveText("Q2");
  await expect(
    p.locator("#performance .recommendation[data-recommended=true]"),
  ).toHaveCount(0);
  for (const name of ["Roleplay", "Coding", "llama.cpp", "vLLM", "Strata"]) {
    await expect(
      p.locator(".recommendation").filter({ hasText: name }),
    ).toBeVisible();
  }
  await p.getByRole("button", { name: "8 users", exact: true }).click();
  await expect(p.locator("#performance")).toContainText("GB more");
  await p.getByRole("button", { name: "1 user", exact: true }).click();
  await expect(p.locator("#performance")).not.toContainText("GB more");
});
test("the dog already has a long folded neck at five slots", async ({
  page: p,
}) => {
  await p.goto("/");
  for (let i = 3; i <= 5; i++) await p.locator("#addGpu").click();
  const neck = p.locator(".longDog .dogNeck");
  await expect(neck).toBeVisible({ timeout: 600 });
  const box = await neck.boundingBox();
  expect(box!.height).toBeGreaterThan(2 * box!.width);
  const folds = p.locator('.longDog [clip-path] rect[y="0"]');
  await expect(folds).toHaveCount(1);
  const heart = await p.locator(".longDog [clip-path] > path").boundingBox();
  const frame = await p.locator(".longDog > svg g[stroke] rect").boundingBox();
  expect(heart!.y).toBeGreaterThan(frame!.y);
  await p.locator("#addGpu").click();
  await expect(folds).toHaveCount(2);
  await p.getByRole("button", { name: "− GPU" }).click();
  await expect(folds).toHaveCount(1);
  expect((await neck.boundingBox())!.height).toBeCloseTo(box!.height, 0);
});
test("pixel dog gains thinner, closer folds past nine GPU slots without cycling", async ({
  page: p,
}) => {
  await p.goto("/");
  let previous:
    { count: number; width: number; gap: number; head: number } | undefined;
  const popup = p.locator(".dogSurprise");
  for (let slots = 3; slots <= 20; slots++) {
    await p.locator("#addGpu").click();
    if (slots === 8 || slots === 16) {
      await expect(popup.locator("strong")).toContainText(
        slots === 8 ? /are you serious/i : /data center/i,
        { timeout: 700 },
      );
      await expect(popup.locator("span")).toHaveText(
        slots === 8
          ? "Lesser Dog shows no signs of stopping."
          : "Lesser Dog has gone where no Dog has gone before.",
      );
      expect((await popup.boundingBox())!.y).toBeLessThan(60);
      await p.locator("#lang").click();
      await expect(popup.locator("span")).toHaveText(
        slots === 8
          ? "Lesser Dog 没有停止的迹象。"
          : "Lesser Dog 已经到了没有狗能到的地方。",
      );
      await popup.getByRole("button").click();
      await p.locator("#lang").click();
    }
    await expect(popup).toHaveCount(0);
    if (slots < 5) continue;
    const current = await p
      .locator('.longDog > svg [clip-path] rect[y="0"]')
      .evaluateAll((rects) => {
        const boxes = rects.map((rect) => rect.getBoundingClientRect());
        return {
          count: boxes.length,
          width: boxes[0].width,
          head: rects[0]
            .parentElement!.querySelector("g")!
            .getBoundingClientRect().width,
          gap: boxes.length > 1 ? boxes[1].x - boxes[0].x : Infinity,
        };
      });
    if (previous) {
      expect(current.count).toBe(previous.count + 1);
      expect(current.width).toBeLessThan(previous.width);
      expect(current.gap).toBeLessThan(previous.gap);
      expect(current.head).toBeLessThan(previous.head);
    }
    previous = current;
  }
});
test("the fifth empty GPU slot triggers the dog and further slots grow the case above the page", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1360, height: 900 });
  await p.goto("/");
  const add = p.locator("#addGpu");
  await p.locator("#addCpu").click();
  await add.click();
  await add.click();
  await expect(p.locator(".board")).toHaveCount(4);
  await expect(p.locator(".longDog")).toHaveCount(0);
  await add.click();
  await expect(p.locator(".longDog")).toBeVisible();
  await expect(p.locator(".board")).toHaveCount(5);
  await expect(p.locator(".installed")).toHaveCount(0);
  await expect(p.locator("#reveal")).toBeDisabled();
  const top = async () =>
    p
      .locator(".tower")
      .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  const five = await top();
  expect(five).toBeLessThan(
    await p
      .locator("#stage")
      .evaluate((el) => el.getBoundingClientRect().top + window.scrollY),
  );
  const buttonTop = await p
    .locator("#addGpu")
    .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  for (let i = 6; i <= 12; i++) {
    await add.click();
  }
  expect(await top()).toBeLessThan(0);
  expect(
    await p
      .locator("#addGpu")
      .evaluate((el) => el.getBoundingClientRect().top + window.scrollY),
  ).toBeCloseTo(buttonTop, 0);
  await expect(p.locator(".tower .board")).toHaveCount(12);
  await expect(p.locator(".tower .board").last()).toHaveText("＋ GPU 12");
  await p.locator("#reset").click();
  await expect(p.locator(".longDog")).not.toBeVisible();
  await expect(p.locator(".socket")).toHaveCount(1);
  await expect(p.locator(".board")).toHaveCount(2);
});
test("two steps, live electricity, device slots and return drag end at performance", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(p.locator("h1")).toHaveText("Should I Go Local?");
  await expect(p.locator(".num")).toHaveCount(2);
  await expect(p.locator(".socket")).toHaveCount(1);
  await expect(p.locator("#edit")).not.toBeVisible();
  await p.locator("#search").fill("RTX 3090");
  const card = p.locator("#list button").first();
  await card.click();
  await p.locator("#rate").fill(".20");
  await expect(p.locator("#electricity")).toHaveText("$2.94");
  await expect(p.locator(".settings .costs")).toContainText("$0");
  await expect(p.locator("#caseName")).toHaveCount(0);
  await expect(p.locator("#setup")).not.toContainText(
    /Owned parts cost|Adjust hours for your routine/,
  );
  await expect(
    p.locator(".settings label:has(#rate) + label input"),
  ).toHaveAttribute("id", "daily");
  await p.locator("#daily").fill("4");
  await expect(p.locator("#electricity")).toHaveText("$5.88");
  await expect(p.locator(".specToggle")).toHaveCount(0);
  await expect(p.locator(".component")).toContainText("PCIe");
  await card.click();
  for (let i = 0; i < 3; i++) {
    await p.locator("#addGpu").click();
    await card.click();
  }
  await expect(p.locator(".board.installed")).toHaveCount(5);
  await expect(p.locator(".longDog")).toBeVisible();
  await expect(p.locator(".longDog .installed")).toHaveCount(5);
  await p.locator("#addGpu").click();
  await card.click();
  await expect(p.locator(".longDog .installed")).toHaveCount(6);
  await p.locator(".installed").last().dragTo(p.locator(".library"));
  await p.locator(".installed").last().dragTo(p.locator(".library"));
  await expect(p.locator(".board.installed")).toHaveCount(4);
  await expect(p.locator("#parts .empty")).toHaveCount(3);
  await expect(p.locator(".longDog")).toBeVisible();
  const removeSlot = p.getByRole("button", { name: "− GPU", exact: true });
  await removeSlot.click();
  await expect(p.locator(".longDog")).toBeVisible();
  await removeSlot.click();
  await expect(p.locator(".longDog")).not.toBeVisible();
  await p.locator(".library .tabs").getByText("CPU").click();
  await p.locator("#list button").first().dragTo(p.locator(".socket"));
  await expect(p.locator(".cpuChip")).toHaveText("9950X");
  await expect(p.locator(".cpuChip")).toHaveCSS("box-shadow", "none");
  await expect(p.locator(".cpuChip")).toHaveCSS("background-image", "none");
  await p.locator("#addCpu").click();
  await p.locator("#list button").first().click();
  await expect(p.locator("#stage .cpuChip")).toHaveCount(2);
  await expect(p.locator("#addCpu")).not.toBeVisible();
  await p.locator("input[name=ram]").first().fill("128");
  await expect(p.locator("input[name=ram]").last()).not.toHaveValue("128");
  await p.locator("#providers").getByText("Qwen", { exact: true }).click();
  await expect(p.locator("#modelGrid")).not.toContainText("Gemma");
  await p.locator("#modelGrid button").filter({ hasText: "Qwen3 14B" }).click();
  await p.locator("#reveal").click();
  await expect(p.locator("#rating")).toHaveText(/Yes|Maybe|No/);
  await expect(p.locator(".gauge")).toHaveCount(3);
  await expect(
    p.locator("#usageToggle,#edit,#verdict,#assumptions,#ratio"),
  ).toHaveCount(0);
  await expect(p.locator(".grid > #performance:last-child")).toBeVisible();
});
test("dedicated industrial and workstation filters only show matching hardware", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#segment").selectOption("Workstation");
  await expect(p.locator("#list")).toContainText("RTX A6000");
  await expect(p.locator("#list")).not.toContainText("RTX 3090");
  await p.locator("#segment").selectOption("Industrial");
  await expect(p.locator("#list button").first()).toBeVisible();
  await expect(p.locator("#list")).not.toContainText("RTX 3090");
  for (const [kind, part] of [
    ["GPU", "RTX 2060 Max-Q"],
    ["CPU", "4900HS"],
  ]) {
    await p.locator(".library .tabs").getByText(kind).click();
    await expect(p.locator('#segment option[value="Laptop"]')).toHaveCount(1, {
      timeout: 1000,
    });
    await p.locator("#segment").selectOption("Laptop");
    await expect(p.locator("#list")).toContainText(part);
    await expect(p.locator("#list")).not.toContainText(/RTX 3090|EPYC/);
  }
});
test("edited custom GPU price only affects one card", async ({ page: p }) => {
  await p.goto("/");
  await p.locator("#custom").click();
  for (const [name, value] of Object.entries({
    name: "Custom 24",
    wattsInput: "280",
    vramInput: "24",
    actualPrice: "750",
  }))
    await p.locator(`[name=${name}]`).fill(value);
  await p.locator("dialog button[type=submit]").click();
  await p.locator("#list button").first().click();
  for (const button of await p
    .getByRole("button", { name: "Buy", exact: true })
    .all())
    await button.click();
  await p.locator(".editPrice").first().click();
  await p.locator("#actualPrice").fill("600");
  await p.locator("dialog button[type=submit]").click();
  await expect(p.locator(".settings .costs")).toContainText("$1,350");
  await p.locator(".editPrice").first().click();
  await p.locator("#actualPrice").fill("750");
  await p.locator("#actualPrice").press("Enter");
  await expect(p.locator(".settings .costs")).toContainText("$1,500");
});
test("drag → performance with unknown price → owned → reset", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(p.locator("#total")).not.toBeVisible();
  await expect(p.locator("#verdict")).not.toBeVisible();
  await p.locator("#search").fill("3090");
  await p.locator("#list button").first().dragTo(p.locator("#stage"));
  await p.locator("#parts").getByText("Buy").click();
  await expect(p.locator(".settings .costs strong").last()).toHaveText("—");
  await p.locator("#modelGrid button").filter({ hasText: "Qwen3 14B" }).click();
  await p.locator("#reveal").click();
  await expect(p.locator("#performance")).toContainText("Qwen3 14B");
  await expect(p.locator(".specLine")).toContainText("24 GB");
  await p.locator(".editPrice").click();
  await p.locator("#actualPrice").fill("7200");
  await p.locator("dialog button[type=submit]").click();
  await expect(p.locator(".settings .costs")).toContainText("$7,200");
  const large = p
    .locator("#modelGrid button")
    .filter({ hasText: "Llama 3.3 70B" });
  await expect(large).toContainText("Not enough memory");
  await expect(large).toBeEnabled({ timeout: 1000 });
  await large.click();
  await expect(p.locator("#performance")).toContainText("Llama 3.3 70B");
  await expect(p.locator(".hub-launch")).toContainText("GB more memory");
  await expect(p.locator(".hub-launch code")).toHaveCount(0);
  await p.locator("#parts").getByText("Owned").click();
  await expect(p.locator(".settings .costs strong").last()).toHaveText("$0");
  await p.locator("#reset").click();
  await expect(p.locator("#performance")).not.toBeVisible();
  await expect(p.locator(".board")).toHaveCount(2);
  await expect(p.locator(".installed")).toHaveCount(0);
  await expect(p.locator("#modelGrid [aria-pressed=true]")).toHaveCount(0);
});
test("mobile report stays local with no usage import or comparison in either language", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 812 });
  const requests: string[] = [];
  p.on("request", (req) => {
    if (
      !req.url().startsWith("http://127.0.0.1:4175/") ||
      req.method() !== "GET"
    )
      requests.push(req.url());
  });
  await p.goto("/");
  await p.locator("#list button").first().click();
  await p
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 8B/ })
    .click();
  await p.locator("#reveal").click();
  await expect(p.locator("#performance")).toBeVisible();
  await expect(p.locator("body")).not.toContainText(/AI usage|compare costs/i);
  await p.locator("#lang").click();
  await expect(p.locator("h1")).toHaveText("我该本地部署吗？");
  await expect(p.locator("#reveal")).toHaveText("我该本地部署吗？");
  await expect(p.locator("#rating")).toHaveText(/^(Yes 😎|Maybe 🤔|No 😢)$/);
  await p.locator("#list button").first().click();
  await p.locator("#reveal").click();
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await expect(p.locator("#performance")).toContainText("生成速度");
  await expect(p.locator("body")).not.toContainText(/AI 用量|对比费用|回本/);
  await expect(p.locator("input[type=file],#usageToggle,#verdict")).toHaveCount(
    0,
  );
  expect(requests).toEqual([]);
});
test("the taller model list fits desktop and narrow mobile screens", async ({
  page: p,
}) => {
  await p.goto("/");
  for (const width of [1280, 320]) {
    await p.setViewportSize({ width, height: 812 });
    const grid = p.locator("#modelGrid");
    expect((await grid.boundingBox())!.height).toBeGreaterThan(
      width === 320 ? 400 : 500,
    );
    const sort = p.getByRole("combobox", { name: "Sort by" });
    await expect(sort).toBeVisible();
    expect((await sort.boundingBox())!.y).toBeLessThan(
      (await grid.boundingBox())!.y,
    );
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
  }
});
test("sort visible models by file size, memory or context while keeping filters and selection", async ({
  page: p,
}) => {
  await p.goto("/");
  const sort = p.getByRole("combobox", { name: "Sort by" });
  await expect(sort).toHaveValue("release", { timeout: 900 });
  await expect(sort.locator("option")).toHaveText(
    ["Release date", "Model size (Q4)", "Memory needed", "Context length"],
    { timeout: 700 },
  );
  await p.getByRole("button", { name: "Sort ascending", exact: true }).click();
  const oldestFirst = await p.locator("#modelGrid time").allTextContents();
  expect(oldestFirst).toEqual([...oldestFirst].sort());
  await p.locator("#list button").first().click();
  await p.locator("#providers").getByText("Qwen", { exact: true }).click();
  const grid = p.locator("#modelGrid");
  const cards = grid.locator("button");
  const selected = cards.filter({ hasText: /^Qwen3 8B/ });
  await selected.click();
  await sort.selectOption("size");
  const numbers = async (pattern: RegExp) =>
    (await cards.allTextContents()).map((text) =>
      Number(text.match(pattern)![1]),
    );
  const sizes = await numbers(/Q4 file: ([\d.]+) GB/);
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await expect(grid).not.toContainText("Llama");
  expect(await grid.evaluate((el) => el.scrollTop)).toBe(0);
  const reverse = p.getByRole("button", {
    name: "Sort descending",
    exact: true,
  });
  await reverse.press("Enter");
  expect(await numbers(/Q4 file: ([\d.]+) GB/)).toEqual([...sizes].reverse());
  await sort.selectOption("memory");
  const memory = await numbers(/4K ≈ ([\d.]+) GB/);
  expect(memory).toEqual([...memory].sort((a, b) => a - b));
  await sort.selectOption("context");
  const contexts = (await cards.allTextContents()).map((text) => {
    const [, value, unit] = text.match(/· (\d+)([KM])/)!;
    return Number(value) * (unit === "M" ? 1024 : 1);
  });
  expect(contexts).toEqual([...contexts].sort((a, b) => b - a));
  await p.locator("#lang").click();
  await expect(p.getByRole("combobox", { name: "排序方式" })).toHaveValue(
    "context",
  );
  await expect(p.locator("#sortBy option")).toHaveText([
    "发布日期",
    "模型大小（Q4）",
    "所需内存",
    "上下文长度",
  ]);
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await expect(p.locator("#reveal")).toBeEnabled();
  await p.locator("#reset").click();
  await expect(p.getByRole("combobox", { name: "排序方式" })).toHaveValue(
    "release",
  );
  const dates = await grid.locator("time").allTextContents();
  expect(dates).toEqual([...dates].sort().reverse());
});
test("provider pills form a union, clearing all restores every model without auto-selection", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.locator("#list button").first().click();
  await expect(p.locator("#reveal")).toBeDisabled();
  await expect(p.locator("#autoModel,select#provider")).toHaveCount(0);
  const pills = p.locator("#providers");
  const grid = p.locator("#modelGrid");
  const count = await grid.locator("button").count();
  await pills.getByText("Qwen", { exact: true }).click();
  await expect(grid).not.toContainText("Gemma");
  await pills.getByText("Google", { exact: true }).click();
  await expect(grid).toContainText("Gemma");
  await expect(grid).toContainText("Qwen3 8B");
  await expect(grid).not.toContainText("Llama 3.3");
  await grid
    .locator("button")
    .filter({ hasText: /^Qwen3 8B/ })
    .click();
  await expect(p.locator("#reveal")).toBeEnabled();
  await pills.getByText("Qwen", { exact: true }).click();
  await expect(p.locator("#reveal")).toBeDisabled();
  await pills.getByText("All", { exact: true }).click();
  await expect(grid.locator("button")).toHaveCount(count);
});
