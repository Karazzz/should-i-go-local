import Papa from "papaparse";
import { Unzip, UnzipInflate } from "fflate";
import { countTokens } from "gpt-tokenizer/encoding/o200k_base";
import { day, empty, merge, type Batch, type Currency } from "./summary";

export type Source = "ChatGPT" | "Claude" | "API";
function invalid(): never {
  throw Error("format");
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}
function amount(value: unknown, decimal = false) {
  if (typeof value !== "number" && typeof value !== "string") invalid();
  if (
    !/^\d+(\.\d{1,2})?$/.test(String(value)) ||
    Number(value) > 1e12 ||
    (!decimal && !Number.isInteger(+value))
  )
    invalid();
  return +value;
}
function present(value: unknown) {
  return value !== undefined && value !== "";
}
function report(raw: unknown, batch: Batch, defaultCurrency: Currency) {
  const r = object(raw);
  const date = String(r.date);
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    invalid();
  const source = String(r.source || "API").trim();
  if (!source || source.length > 64) invalid();
  const id = String(r.id || date);
  const currency = r.currency || defaultCurrency;
  if (currency !== "USD" && currency !== "CNY") invalid();
  const measured = [r.input, r.cached, r.output].some(present);
  if (measured) {
    const [input, cached, output] = [r.input, r.cached, r.output].map((x) =>
      present(x) ? amount(x) : 0,
    );
    if (cached > input) invalid();
    batch.rows.push({
      source,
      id,
      date,
      input,
      cached,
      output,
      kind: "reported",
      calls: present(r.calls) ? amount(r.calls) : undefined,
    });
  }
  if (!measured && ![r.api, r.subscription].some(present)) invalid();
  for (const kind of ["api", "subscription"] as const) {
    if (present(r[kind]))
      batch.bills.push({
        source,
        id: kind + ":" + id,
        date,
        kind,
        currency,
        cents: Math.round(amount(r[kind], true) * 100),
      });
  }
}
function conversation(
  raw: unknown,
  source: "Claude" | "ChatGPT",
  batch: Batch,
  timeZone?: string,
) {
  const chat = object(raw);
  const gpt = source === "ChatGPT";
  const entries = gpt
    ? Object.values(object(chat.mapping))
    : chat.chat_messages;
  if (!Array.isArray(entries)) invalid();
  for (const entry of entries) {
    const payload = gpt ? object(entry).message : entry;
    if (!payload) continue;
    const msg = object(payload);
    const role = gpt ? object(msg.author).role : msg.sender;
    if (!["assistant", "human", "user"].includes(String(role))) continue;
    if (
      gpt &&
      msg.metadata &&
      object(msg.metadata).is_visually_hidden_from_conversation
    )
      continue;
    const parts = gpt ? object(msg.content).parts : msg.content;
    const content = Array.isArray(parts)
      ? parts
          .map((p) =>
            typeof p === "string"
              ? p
              : p?.type === "text" && typeof p.text === "string"
                ? p.text
                : "",
          )
          .filter(Boolean)
          .join("\n")
      : "";
    const text =
      content || (!gpt && typeof msg.text === "string" ? msg.text : "");
    if (!text) continue;
    const id = gpt ? msg.id : msg.uuid;
    const time = gpt ? msg.create_time : msg.created_at;
    if (typeof id !== "string" || !id || !time) continue;
    const date = day(
      typeof time === "number" ? time * 1000 : String(time),
      timeZone,
    );
    const tokens = countTokens(text, { disallowedSpecial: new Set() });
    batch.rows.push({
      id,
      source,
      date,
      kind: "estimated",
      cached: 0,
      input: role === "assistant" ? 0 : tokens,
      output: role === "assistant" ? tokens : 0,
    });
  }
}
const limit = 96 * 1024 * 1024;
function extract(bytes: Uint8Array, consume: (json: string) => void) {
  let size = 0,
    opened = 0,
    finished = 0;
  const zip = new Unzip((entry) => {
    if (!/(^|\/)conversations(?:[-_]\d+)?\.json$/i.test(entry.name)) return;
    if (++opened > 100 || (entry.originalSize ?? 0) > limit)
      throw Error("limit");
    let body = "";
    const decoder = new TextDecoder("utf-8", { fatal: true });
    entry.ondata = (error, chunk, final) => {
      if (error) invalid();
      size += chunk.length;
      if (size > limit) throw Error("limit");
      body += decoder.decode(chunk, { stream: !final });
      if (final) {
        consume(body);
        body = "";
        finished++;
      }
    };
    entry.start();
  });
  zip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 16384)
    zip.push(bytes.subarray(i, i + 16384), i + 16384 >= bytes.length);
  if (!opened || finished !== opened) invalid();
}
export async function parse(
  file: File,
  source: Source,
  currency: Currency = "USD",
  timeZone?: string,
) {
  if (file.size > limit) throw Error("limit");
  const batch: Batch = { rows: [], bills: [] };
  function consume(body: string) {
    let records: unknown;
    if (/\.csv$/i.test(file.name)) {
      const csv = Papa.parse(body, {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (h) => h.trim().toLowerCase(),
      });
      if (csv.errors.length) invalid();
      records = csv.data;
    } else records = JSON.parse(body);
    if (!Array.isArray(records)) invalid();
    for (const row of records)
      source === "API"
        ? report(row, batch, currency)
        : conversation(row, source, batch, timeZone);
  }
  if (/\.zip$/i.test(file.name))
    extract(new Uint8Array(await file.arrayBuffer()), consume);
  else consume(await file.text());
  if (!batch.rows.length && !batch.bills.length) invalid();
  return merge(empty, batch);
}
