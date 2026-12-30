export { models, hardware, models as catalog } from "./setup/capacity.js";
export type { Rig, Part, Model } from "./setup/capacity.js";
export {
  estimate,
  gpuDevices,
  kvPerToken,
  grade,
  userCounts,
  ratedLoad,
} from "./setup/performance.js";
export type { Estimate, Deployment, Users } from "./setup/performance.js";
export { recommend } from "./advice/rank.js";
export { detectRig } from "./detect/match.js";
export type { Detection } from "./detect/match.js";
