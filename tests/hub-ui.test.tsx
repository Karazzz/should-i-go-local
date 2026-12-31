import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Hub, Launch } from "../src/hub/Hub";
import { Language, locale } from "../src/ui";
import { estimate } from "../src/setup/performance";
import { hardware, models } from "../src/setup/capacity";

describe("Hub and Launch panels", () => {
  it("prefills a deep link and waits for explicit action", () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error());
    const onModel = vi.fn();
    try {
      const view = renderToStaticMarkup(
        <Hub initial="sample/repo" onModel={onModel} />,
      );
      expect(view).toContain("<dialog");
      expect(view).toContain('value="sample/repo"');
      expect(view).toContain("huggingface.co");
      expect(fetch).not.toHaveBeenCalled();
      expect(onModel).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });
  it("disables malformed links and localizes both panels", () => {
    const parts = [hardware.find((p) => p.name === "RTX 4090")!];
    const model = models.find((m) => m.repo === "Qwen/Qwen3-4B")!;
    const view = renderToStaticMarkup(
      <Language.Provider value={locale(true)}>
        <Hub initial="bad/repo?a=b" onModel={() => {}} />
        <Launch estimate={estimate(parts, model)} parts={parts} />
      </Language.Provider>,
    );
    expect(view).toMatch(/<button[^>]* disabled/);
    expect(view).toContain("导入");
    expect(view).toContain("立即运行");
    expect(view).toContain("安装");
    expect(view).toContain("复制");
    expect(view).toContain("llama-cli");
    expect(view).not.toMatch(/<details|--list-devices/);
  });
  it("withholds commands and download links when capacity is insufficient", () => {
    const parts = [hardware.find((p) => p.name === "RTX 4090")!];
    const model = { ...models[0], weights: 1000 };
    const view = renderToStaticMarkup(
      <Launch estimate={estimate(parts, model)} parts={parts} />,
    );
    expect(view).not.toContain("Run it now");
    expect(view).toContain("memory");
    expect(view).not.toMatch(/<code|href=/);
  });
});
