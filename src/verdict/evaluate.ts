import type { Fit } from "../setup/capacity";
import { compare } from "./cost";
export function runtime(
  input: number,
  output: number,
  prefill: number,
  decode: number,
) {
  if (!(prefill > 0 && decode > 0)) return null;
  return input / prefill + output / decode;
}
type Parameters = {
  fixed: number;
  api: number | null;
  ratio: number;
  watts: number;
  hours: number | null;
  tariff: number;
  target: number;
  fit: Fit;
  cancel: boolean;
  upfront: number;
};
export function evaluate(p: Parameters) {
  if (p.api === null || p.hours === null) return { label: null };
  const fraction = p.ratio / 100;
  const cloud = p.fixed + p.api;
  const retained =
    (p.cancel ? 0 : p.fixed) + Math.round(p.api * (1 - fraction));
  const electricity = (p.watts / 1000) * p.hours * p.tariff;
  const running = Math.round(electricity * fraction);
  if (
    ![p.upfront, cloud, retained, running, Math.round(electricity)].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    )
  )
    return { label: null };
  const comparison = compare(
    cloud,
    { running: Math.round(electricity), upfront: p.upfront, retained: 0 },
    { upfront: p.upfront, running, retained },
  );
  const pay = comparison.hybrid.paybackMonths;
  const label =
    p.fit === "insufficient" || p.ratio === 0 || pay === null || pay > p.target
      ? "cloud"
      : p.ratio === 100 && retained === 0
        ? "local"
        : "hybrid";
  return { ...comparison, label, running, retained };
}
