import { test, expect } from "vitest";
import { summarize, day, merge, type Batch } from "../src/usage/summary";
const range = { start: "2026-12-30", end: "2027-01-01" };
const row = {
  id: "a",
  source: "API",
  date: range.start,
  input: 96e6,
  cached: 72e6,
  output: 4e6,
  kind: "reported" as const,
};
const bill = {
  id: "bill",
  source: "API",
  date: range.start,
  cents: 60000,
  kind: "subscription" as const,
};
const batch: Batch = { rows: [row], bills: [bill] };
test("local day near midnight", () =>
  expect(day("2026-12-31T16:00:00Z", "Asia/Shanghai")).toBe("2027-01-01"));
test("cached input is a subset and missing days remain unknown", () => {
  const data = summarize(
    {
      rows: [
        row,
        { ...row, id: "b", date: range.end, input: 0, output: 0, cached: 0 },
      ],
      bills: [],
    },
    range,
  );
  expect(data.days.map((d) => d.tokens)).toEqual([1e8, null, 0]);
  expect(data.totalTokens).toBe(1e8);
  expect(data.monthly).toBeNull();
});
test("overlapping records count once; reject conflicting values", () => {
  const copy = merge(batch, batch);
  expect(summarize(copy, range)).toMatchObject({
    monthly: 60000,
    paid: 60000,
    totalTokens: 1e8,
  });
  expect(() =>
    merge(batch, { ...batch, rows: [{ ...row, input: 100e6 }] }),
  ).toThrow();
});
test("daily API costs prorated only across covered days, charges outside window excluded", () => {
  const bills = [
    { ...bill, kind: "api" as const, cents: 100 },
    { ...bill, kind: "api" as const, id: "other", date: "2026-12-28" },
  ];
  expect(summarize({ rows: [], bills }, range)).toMatchObject({
    paid: 100,
    monthly: 3000,
  });
});
test("manual and imported usage or bills cannot overlap in either order", () => {
  const manual: Batch = {
    rows: [{ ...row, id: "manual", kind: "manual", end: range.end }],
    bills: [{ ...bill, kind: "api", id: "manual:api", end: range.end }],
  };
  const imported: Batch = {
    rows: [{ ...row, date: range.end }],
    bills: [{ ...bill, date: range.end, kind: "api" }],
  };
  for (const [a, b] of [
    [manual, imported],
    [imported, manual],
  ]) {
    expect(() => merge(a, { rows: b.rows, bills: [] })).toThrow("conflict");
    expect(() => merge(a, { rows: [], bills: b.bills })).toThrow("conflict");
  }
});
test("independent observed days project per account", () => {
  const data = summarize(
    {
      rows: [
        { ...row, input: 100, cached: 0, output: 1 },
        {
          ...row,
          source: "other",
          end: range.end,
          input: 300,
          cached: 0,
          output: 3,
        },
      ],
      bills: [],
    },
    range,
  );
  expect(data).toMatchObject({ monthlyInput: 6000, monthlyOutput: 60 });
});
test("previous month payment covers through next billing date without counting as paid again", () => {
  const data = summarize(
    { rows: [row], bills: [{ ...bill, date: "2026-12-15" }] },
    range,
  );
  expect(data).toMatchObject({ monthly: 60000, paid: 0, unbilled: [] });
});
test("aggregate use cannot create invented daily data", () => {
  const data = {
    rows: [{ ...row, end: range.end }],
    bills: [{ ...bill, end: range.end, kind: "api" as const }],
  };
  expect(summarize(data, range)).toMatchObject({
    totalTokens: 1e8,
    api: 600000,
  });
  expect(summarize(data, range).days[0].tokens).toBeNull();
  expect(summarize(data, { ...range, start: range.end })).toMatchObject({
    partial: true,
    totalTokens: 0,
    monthly: null,
  });
});
