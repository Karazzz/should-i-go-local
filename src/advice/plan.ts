import type { Model, Part, Rig } from "../setup/capacity";
import { estimate, type Estimate } from "../setup/performance";
import { qualifies, type Limits } from "./rank";

type Reason = "minimal" | "power" | "speed";
type Plan = {
  rig: Rig;
  added: number;
  removed: number;
  watts: number | null;
  estimate: Estimate;
  reasons: Reason[];
};

export function gpuPool(parts: Part[], servers: boolean) {
  // Some older entries lack a segment. Use the Builder's server families too.
  const server =
    /Server Edition|Instinct|Tesla|^([ABHL]\d|T4$|GB\d)|V[67]\d\d$|SXM/;
  return parts.filter(
    (p) =>
      p.type === "GPU" &&
      p.segment !== "Industrial" &&
      p.segment !== "Laptop" &&
      (servers || (p.segment !== "Server" && !server.test(p.name))),
  );
}

export function planGpus(
  parts: Part[],
  model: Model,
  cards: Part[],
  limits: Limits = {},
): Plan[] {
  const cpus = parts.filter((p) => p.type === "CPU");
  const current = parts.filter((p) => p.type === "GPU");
  const options: Plan[] = [];
  const users = limits.users;

  function consider(gpus: Part[], added: number, removed: number) {
    const installed = [...cpus, ...gpus];
    // Try every existing placement before suggesting a GPU purchase.
    const placements =
      added || removed
        ? (["single", "split"] as const)
        : (["single", "split", "cpu", "offload", "expert"] as const);
    for (const deployment of placements) {
      const x = estimate(installed, model, { users, deployment });
      if (!qualifies(installed, x, limits)) continue;
      const rig: Rig = [cpus[0] ?? null, cpus[1] ?? null, ...gpus];
      while (rig.length < 4) rig.push(null);
      const watts = installed.every(
        (p) => p.watts > 0 && Number.isFinite(p.watts),
      )
        ? installed.reduce((sum, p) => sum + p.watts, 0)
        : null;
      options.push({ rig, added, removed, watts, estimate: x, reasons: [] });
    }
  }

  consider(current, 0, 0);
  for (const card of cards) {
    if (card.type !== "GPU" || !(card.vram && card.bandwidth)) continue;
    const compatible = current.every((p) => p.brand === card.brand);
    const reusable = current.filter(
      (p) =>
        p.brand === card.brand &&
        p.name === card.name &&
        p.vram === card.vram &&
        p.bandwidth === card.bandwidth &&
        p.watts === card.watts &&
        p.devices === card.devices,
    );
    const copies: Part[] = [];
    for (let n = 1; n <= 4; n++) {
      copies.push({ ...card, owned: false, price: null });
      if (compatible) consider([...current, ...copies], n, 0);
      const keep = reusable.slice(0, n);
      if (keep.length < current.length) {
        const added = n - keep.length;
        consider(
          [...keep, ...copies.slice(0, added)],
          added,
          current.length - keep.length,
        );
      }
    }
  }

  const power = (a: Plan, b: Plan) =>
    (a.watts ?? Infinity) - (b.watts ?? Infinity);
  const changes = (a: Plan, b: Plan) =>
    a.removed - b.removed || a.added - b.added;
  const speed = (a: Plan, b: Plan) => {
    // Identical cards can differ by a few ulps when the split changes.
    // Only break ranking ties here; the eligibility threshold stays exact.
    const delta = b.estimate.rate! - a.estimate.rate!;
    return Math.abs(delta) < 1e-9 ? 0 : delta;
  };
  const result: Plan[] = [];
  function select(reason: Reason, compare: (a: Plan, b: Plan) => number) {
    const best = options.sort(compare)[0];
    if (!best || (reason === "power" && best.watts === null)) return;
    if (!best.reasons.length) result.push(best);
    best.reasons.push(reason);
  }
  select("minimal", (a, b) => changes(a, b) || power(a, b) || speed(a, b));
  select("power", (a, b) => power(a, b) || changes(a, b) || speed(a, b));
  select("speed", (a, b) => speed(a, b) || power(a, b) || changes(a, b));
  return result;
}
