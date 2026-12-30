import { createInterface } from "node:readline";
import { models, estimate, recommend, detectRig } from "./index.mjs";

function tool(name, description, properties = {}) {
  return {
    name,
    description,
    inputSchema: {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  };
}
const tools = [
  tool(
    "detect_hardware",
    "Read this machine's CPU, RAM and graphics adapters.",
  ),
  tool(
    "recommend_models",
    "Estimate up to five suitable catalog models for this machine.",
  ),
  tool("estimate_model", "Estimate one catalog model for this machine.", {
    repo: { type: "string" },
  }),
];
const versions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

export function respond(request, detect) {
  const { id, method, params } = request ?? {};
  const base = { jsonrpc: "2.0", id: id ?? null };
  const ok = (result) => ({ ...base, result });
  const error = (code, message) => ({ ...base, error: { code, message } });
  if (request?.jsonrpc !== "2.0" || typeof method !== "string")
    return error(-32600, "Invalid request");
  if (id === undefined) return;
  if (method === "initialize")
    return ok({
      protocolVersion: versions.includes(params?.protocolVersion)
        ? params.protocolVersion
        : versions[0],
      capabilities: { tools: {} },
      serverInfo: { name: "should-i-go-local", version: "1.0.0" },
    });
  if (method === "ping") return ok({});
  if (method === "tools/list") return ok({ tools });
  if (method !== "tools/call") return error(-32601, "Method not found");
  const name = params?.name;
  const args = params?.arguments ?? {};
  const model = models.find((m) => m.repo === args.repo);
  if (
    !tools.some((t) => t.name === name) ||
    typeof args !== "object" ||
    Array.isArray(args) ||
    (name === "estimate_model"
      ? !model || Object.keys(args).length !== 1
      : Object.keys(args).length)
  )
    return error(-32602, "Unknown tool or invalid arguments");
  const facts = detect();
  const parts = detectRig(facts).filter(Boolean);
  const data =
    name === "detect_hardware"
      ? facts
      : name === "estimate_model"
        ? estimate(parts, model)
        : recommend(parts, models).slice(0, 5);
  return ok({ content: [{ type: "text", text: JSON.stringify(data) }] });
}

export async function serveMcp(detect) {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of input) {
    let request;
    try {
      request = JSON.parse(line);
    } catch {
      console.log(
        JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        }),
      );
      continue;
    }
    const response = respond(request, detect);
    if (response) console.log(JSON.stringify(response));
  }
}
