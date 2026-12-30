import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Advice } from "../src/advice/Advice";
import { hardware, models } from "../src/setup/capacity";
import { Language, locale } from "../src/ui";

const props = { catalog: models, onPick() {}, onApply() {} };

test("with empty hardware, the planner exposes every target and preselects an imported model", () => {
  const target = { ...models[0], name: "Extra", repo: "custom/Extra" };
  const html = renderToStaticMarkup(
    <Advice {...props} parts={[]} target={target} />,
  );
  expect(html).toContain("Target model");
  expect(html).toMatch(/<option[^>]+selected=""[^>]*>Extra<\/option>/);
  for (const m of models) expect(html).toContain(`value="${m.repo}"`);
});

test("with a rig, the Chinese panel offers model priorities and concurrency", () => {
  const html = renderToStaticMarkup(
    <Language.Provider value={locale(true)}>
      <Advice {...props} parts={[hardware[0]]} />
    </Language.Provider>,
  );
  expect(html).toContain("编程");
  expect(html).toContain("中文");
  expect(html).toContain("并发");
  expect(html).not.toContain("Target model");
});
