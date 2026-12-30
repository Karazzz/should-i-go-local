// Record only the public UI and a predetermined example. No device scan.
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

assert(!existsSync("dist/hardware"), "Use npm run build:public for the demo");
const dir = ".superpowers/demo-frames";
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4251 } });
const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.addStyleTag({
    content: "*{scroll-behavior:auto!important;transition:none!important}",
  });
  const shot = async (i) =>
    page.screenshot({ path: `${dir}/${i}.png`, animations: "disabled" });
  await page.locator("#search").fill("RTX 4090");
  await shot(0);
  await page.locator("#list button").first().click();
  await shot(1);
  await page.locator(".advice summary").click();
  await page.locator(".advice-results button").first().waitFor();
  await page.locator("#models").evaluate((el) => el.scrollIntoView());
  await shot(2);
  await page.locator(".advice-results button").first().click();
  await page.locator("#reveal").click();
  await page.locator("#performance").evaluate((el) => el.scrollIntoView());
  await shot(3);
  await page.locator("#shareReport").click();
  await page.locator(".shareStudio img").evaluate((img) => img.decode());
  await shot(4);
  execFileSync("python", [
    "-c",
    `
from PIL import Image
frames = [Image.open('${dir}/%d.png'%i).convert('RGB').resize((960,600),Image.Resampling.LANCZOS) for i in range(5)]
frames[0].save('docs/share-demo.gif', save_all=True, append_images=frames[1:], duration=[1100,1600,2100,2300,3000], loop=0)
`,
  ]);
} finally {
  await browser.close();
  await server.close();
}
