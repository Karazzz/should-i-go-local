import { test, expect } from "vitest";
import { compare } from "../src/verdict/cost";
const local = { upfront: 720000, retained: 0, running: 8000 };
const run = (retained: number) => compare(60000, local, { ...local, retained });
test("cash flow counts capital once", () => {
  const s = run(16000);
  expect(s.hybrid).toMatchObject({
    saving: 36000,
    paybackMonths: 20,
    totals: { 12: 1008000, 24: 1296000, 36: 1584000 },
  });
  expect(s.cloud.totals[24]).toBe(1440000);
});
test("unchanged subscription or zero savings never pays back", () => {
  expect(run(60000).hybrid).toMatchObject({
    saving: -8000,
    paybackMonths: null,
  });
  expect(run(52000).hybrid.paybackMonths).toBeNull();
});
test("already owned can pay back immediately", () =>
  expect(
    compare(60000, { ...local, upfront: 0 }, local).local.paybackMonths,
  ).toBe(0));
test.each([-1, Infinity, NaN])("invalid cash flow %s", (v) =>
  expect(() => run(v)).toThrow(),
);
