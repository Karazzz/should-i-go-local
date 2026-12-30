import type { Model, Part } from "../setup/capacity.js";
import { estimate, type Estimate, type Users } from "../setup/performance.js";

export type Limits = {
  minQuant?: 3 | 4;
  minContext?: number;
  minRate?: number;
  users?: Users;
};

export type Priority =
  "balanced" | "coding" | "chinese" | "speed" | "context" | "size" | "sessions";

export function qualifies(parts: Part[], x: Estimate, limits: Limits) {
  if (x.fit === "split" || x.fit === "offload") {
    const vendors = new Set(
      parts.filter((p) => p.type === "GPU").map((p) => p.brand),
    );
    if (vendors.size > 1) return false;
  }
  return (
    x.fit !== "unknown" &&
    x.fit !== "insufficient" &&
    x.grade !== "no" &&
    x.quant >= (limits.minQuant ?? 3) &&
    x.context >= (limits.minContext ?? 4096) &&
    x.rate !== null &&
    Number.isFinite(x.rate) &&
    x.rate >= (limits.minRate ?? 5)
  );
}

function matches(repo: string, priority: Priority) {
  if (priority === "coding")
    return /(^|[-_.])coder?([-_.]|$)/i.test(repo.split("/")[1]);
  // Original dense Qwen3 release: documented Chinese support (see docs/advice.md).
  if (priority === "chinese")
    return /^Qwen\/Qwen3-(0\.6|1\.7|4|8|14|32)B$/i.test(repo);
  return true;
}

function compare(a: Estimate, b: Estimate, priority: Priority) {
  const speed = b.rate! - a.rate!;
  const context = b.context - a.context;
  const size = b.model.weights - a.model.weights;
  if (priority === "speed" && speed) return speed;
  if (priority === "context" && context) return context;
  if (priority === "size" && size) return size;
  if (priority === "sessions" && a.sessions !== b.sessions)
    return b.sessions - a.sessions;
  return (
    Number(b.grade === "yes") - Number(a.grade === "yes") ||
    b.quant - a.quant ||
    Number(b.rate! >= 15) - Number(a.rate! >= 15) ||
    size ||
    context ||
    speed
  );
}

export function rankModels(
  parts: Part[],
  catalog: Model[],
  priority: Priority,
  limits: Limits = {},
): Estimate[] {
  return catalog
    .filter((m) => matches(m.repo, priority))
    .flatMap((m) => {
      const users = limits.users;
      const primary = estimate(parts, m, { users });
      if (qualifies(parts, primary, limits)) return [primary];
      // The default placement targets 4K per user; longer contexts may need a split.
      if (!primary.available.split || primary.deployment === "split") return [];
      const split = estimate(parts, m, { users, deployment: "split" });
      return qualifies(parts, split, limits) ? [split] : [];
    })
    .filter(
      (x) => priority !== "sessions" || x.sessions >= Math.max(2, x.users),
    )
    .sort((a, b) => compare(a, b, priority));
}

export function recommend(parts: Part[], catalog: Model[]): Estimate[] {
  return rankModels(parts, catalog, "balanced");
}
