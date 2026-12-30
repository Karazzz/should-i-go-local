import { test, expect } from "vitest";
test("extreme runtime input cannot crash financial view", () => {
  expect(evaluate({ ...input, hours: 1e30 })).toMatchObject({ label: null });
});
import { runtime, evaluate } from "../src/verdict/evaluate";
test("separate input and output speeds", () => {
  expect(runtime(1000, 100, 100, 10)).toBe(20);
  expect(runtime(1000, 100, 0, 10)).toBeNull();
});
const input = {
  upfront: 720000,
  fixed: 16000,
  api: 44000,
  ratio: 100,
  watts: 400,
  hours: 250,
  tariff: 80,
  target: 24,
  fit: "split" as const,
  cancel: false,
};
test("multiple cards permit financial decision; subscriptions remain", () => {
  expect(evaluate(input)).toMatchObject({
    label: "hybrid",
    hybrid: { saving: 36000, paybackMonths: 20 },
  });
  expect(evaluate({ ...input, target: 18 }).label).toBe("cloud");
  expect(evaluate({ ...input, cancel: true }).label).toBe("local");
});
test("reducing usage never reduces a retained subscription", () => {
  expect(evaluate({ ...input, api: 0, fixed: 60000, ratio: 50 })).toMatchObject(
    { hybrid: { saving: -4000, paybackMonths: null } },
  );
});
test("no forced recommendation for unknown bills or energy", () => {
  expect(evaluate({ ...input, hours: null }).label).toBeNull();
  expect(evaluate({ ...input, api: null }).label).toBeNull();
});
