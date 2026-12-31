// Record only the public UI and a predetermined example. No device scan.
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

assert(!existsSync("dist/hardware"), "Use npm run build:public for the demo");
const server = await preview({ preview: { host: "127.0.0.1", port: 4251 } });
const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
try {
  await record(false);
  await record(true);
} finally {
  await browser.close();
  await server.close();
}

async function record(zh) {
  const lang = zh ? "zh-CN" : "en";
  const dir = `.superpowers/demo-frames/${lang}`;
  mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1152, height: 816 },
  });
  await page.goto(server.resolvedUrls.local[0] + (zh ? "?lang=zh" : ""));
  await page.locator("#search").fill("RTX 4090");
  assert.equal(await page.locator("html").getAttribute("lang"), lang);
  await page.addStyleTag({
    content: `
      * { scroll-behavior: auto !important; transition: none !important }
      body { padding-bottom: 84px }
      [data-caption]::after {
        content: attr(data-caption); position: fixed; inset: auto 0 0;
        background: #092f29; color: #adf6ce; text-align: center;
        font: 650 26px/64px system-ui; pointer-events: none; z-index: 100;
      }
      [data-highlight] { outline: 4px solid #ed9824 !important; outline-offset: -4px }
    `,
  });
  const durations = [];
  async function shot(ms, caption, target) {
    await page.mouse.move(0, 0);
    await page.evaluate((text) => {
      document.querySelector("[data-caption]")?.removeAttribute("data-caption");
      document
        .querySelector("[data-highlight]")
        ?.removeAttribute("data-highlight");
      const layer = document.querySelector("dialog[open]") ?? document.body;
      layer.dataset.caption = text;
    }, caption);
    if (target) {
      await target.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > innerHeight - 64)
          throw new Error(`Demo target obscured: ${el.innerText}`);
        el.dataset.highlight = "";
      });
    }
    await page.screenshot({
      path: `${dir}/${durations.length}.png`,
      animations: "disabled",
    });
    durations.push(ms);
  }
  const gpu = page
    .locator("#list")
    .getByRole("button", { name: /RTX 4090 NVIDIA/ });
  const add = zh ? "01　添加一张 RTX 4090 显卡" : "01   Add an RTX 4090";
  await shot(1300, add, gpu);
  await gpu.click();
  await shot(1300, add, page.locator(".board.installed"));
  await page
    .locator("#providers")
    .getByRole("button", { name: "Qwen", exact: true })
    .click();
  const model = page
    .locator("#modelGrid button")
    .filter({ hasText: /^Qwen3 8B/ });
  await model.click();
  await model.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.locator("#models").evaluate((el) => el.scrollIntoView());
  await shot(1900, zh ? "02　选择 Qwen3 8B" : "02   Pick Qwen3 8B", model);
  const reveal = page.locator("#reveal");
  await reveal.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await shot(
    1300,
    zh ? "03　点击按钮查看报告" : "03   Check your build",
    reveal,
  );
  await reveal.click();
  await page.locator("#performance").evaluate((el) => el.scrollIntoView());
  assert.match(await page.locator("#performance").innerText(), /Qwen3 8B/);
  assert.match(await page.locator(".gauges").innerText(), /tok\/s/);
  await shot(
    3200,
    zh
      ? "03　查看可用上下文和预计生成速度"
      : "03   Check usable context and estimated speed",
  );
  const share = page.locator("#shareReport");
  await shot(1100, zh ? "04　分享配置" : "04   Share your build", share);
  await share.click();
  await page.locator(".shareStudio img").evaluate((img) => img.decode());
  const copy = zh ? "复制 HTML" : "Copy HTML";
  await shot(
    2600,
    zh
      ? "04　保存 PNG，或复制 HTML 到网页或 README"
      : "04   Save a PNG or copy HTML for your site or README",
    page.getByRole("button", { name: copy }),
  );
  await page.close();
  execFileSync("python", [
    "-c",
    `
from PIL import Image
durations = [${durations}]
frames = [Image.open('${dir}/%d.png'%i).convert('RGB').resize((960,680),Image.Resampling.LANCZOS) for i in range(len(durations))]
output = 'docs/share-demo${zh ? ".zh-CN" : ""}.gif'
frames[0].save(output, save_all=True, append_images=frames[1:], duration=durations, loop=0)
assert Image.open(output).n_frames == len(durations)
`,
  ]);
}
