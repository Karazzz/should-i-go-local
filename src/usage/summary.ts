export type DateRange = { start: string; end: string };
type RecordBase = { id: string; source: string; date: string; end?: string };
export type Usage = RecordBase & {
  input: number;
  cached: number;
  output: number;
  calls?: number;
  kind: "reported" | "estimated" | "manual";
};
export type Currency = "CNY" | "USD";
export type Bill = RecordBase & {
  kind: "subscription" | "api";
  cents: number;
  currency?: Currency;
};
export type Batch = { rows: Usage[]; bills: Bill[] };
export const empty: Batch = { rows: [], bills: [] };
export const exchange = 7.5;
export function convert(cents: number, from: Currency, to: Currency) {
  return from === to
    ? cents
    : Math.round(cents * (to === "CNY" ? exchange : 1 / exchange));
}
export function day(date: string | number | Date, timeZone?: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
}
export const shift = (date: string, count: number) =>
  new Date(Date.parse(date) + 86400000 * count).toISOString().slice(0, 10);
export function length(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / 86400000 + 1;
}
export function merge(previous: Batch, next: Batch): Batch {
  function unique<T extends Usage | Bill>(records: T[]) {
    const seen = new Map<string, T>();
    const coverage = new Map<string, boolean>();
    for (const item of records) {
      const key = JSON.stringify([item.source, item.id]);
      const old = seen.get(key);
      if (old && JSON.stringify(old) !== JSON.stringify(item))
        throw Error("conflict");
      if (old) continue;
      // Many individual chat messages can share a date. Daily totals cannot.
      const group = "input" in item ? "usage" : item.kind;
      const messages = item.kind === "estimated";
      for (
        let date = item.date;
        date <= (item.end ?? item.date);
        date = shift(date, 1)
      ) {
        const bucket = JSON.stringify([item.source, group, date]);
        if (coverage.has(bucket) && !(messages && coverage.get(bucket)))
          throw Error("conflict");
        coverage.set(bucket, messages);
        if (date === (item.end ?? item.date)) break;
      }
      seen.set(key, item);
    }
    return [...seen.values()];
  }
  return {
    rows: unique([...previous.rows, ...next.rows]),
    bills: unique([...previous.bills, ...next.bills]),
  };
}
function renewal(date: string) {
  const d = new Date(date);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0),
  ).getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + 1, Math.min(d.getUTCDate(), last));
  return d.toISOString().slice(0, 10);
}
export function summarize(
  batch: Batch,
  { start, end }: DateRange,
  currency: Currency = "USD",
) {
  const count = length(start, end);
  if (!Number.isInteger(count) || count < 1 || count > 3660)
    throw RangeError("range");
  let partial = false;
  function within(item: RecordBase) {
    const last = item.end ?? item.date;
    if (last < start || item.date > end) return false;
    if (item.date < start || last > end) {
      partial = true;
      return false;
    }
    return true;
  }
  const rows = batch.rows.filter(within),
    bills = batch.bills.filter(
      (b) =>
        within(b) ||
        (b.kind === "subscription" && b.date < start && renewal(b.date) > end),
    );
  const days = Array.from({ length: count }, (_, i) => ({
    date: shift(start, i),
    tokens: null as number | null,
    input: 0,
    output: 0,
    cached: 0,
  }));
  let input = 0,
    output = 0,
    cached = 0;
  const coverage = new Set<string>();
  const accounts = new Map<
    string,
    { input: number; output: number; days: Set<string> }
  >();
  for (const row of rows) {
    input += row.input;
    output += row.output;
    cached += row.cached;
    const span = length(row.date, row.end ?? row.date);
    const account = accounts.get(row.source) ?? {
      input: 0,
      output: 0,
      days: new Set<string>(),
    };
    account.input += row.input;
    account.output += row.output;
    for (let i = 0; i < span; i++) {
      const date = i === 0 ? row.date : shift(row.date, i);
      coverage.add(date);
      account.days.add(date);
    }
    accounts.set(row.source, account);
    if (span !== 1) continue;
    const d = days[length(start, row.date) - 1];
    d.input += row.input;
    d.output += row.output;
    d.cached += row.cached;
    d.tokens = d.input + d.output;
  }
  const metered = new Map<string, { amount: number; dates: Set<string> }>();
  const subscriptions = new Map<string, { date: string; amount: number }>();
  let paid = 0;
  for (const b of bills) {
    const amount = convert(b.cents, b.currency ?? currency, currency);
    if (b.date >= start) paid += amount;
    if (b.kind === "subscription") {
      if ((subscriptions.get(b.source)?.date ?? "") <= b.date)
        subscriptions.set(b.source, { date: b.date, amount });
    } else {
      const entry = metered.get(b.source) ?? {
        amount: 0,
        dates: new Set<string>(),
      };
      entry.amount += amount;
      for (let i = 0; i < length(b.date, b.end ?? b.date); i++)
        entry.dates.add(shift(b.date, i));
      metered.set(b.source, entry);
    }
  }
  const fixed = [...subscriptions.values()].reduce(
    (sum, b) => sum + b.amount,
    0,
  );
  const api = [...metered.values()].reduce(
    (sum, b) => sum + Math.round((b.amount * 30) / b.dates.size),
    0,
  );
  return {
    coverageBySource: new Map([...accounts].map(([k, a]) => [k, a.days.size])),
    monthlyInput: [...accounts.values()].reduce(
      (n, a) => n + (30 * a.input) / a.days.size,
      0,
    ),
    monthlyOutput: [...accounts.values()].reduce(
      (n, a) => n + (30 * a.output) / a.days.size,
      0,
    ),
    apiDays: new Map([...metered].map(([k, a]) => [k, a.dates.size])),
    rows,
    bills,
    days,
    totalTokens: input + output,
    input,
    output,
    cached,
    covered: coverage.size,
    partial,
    paid,
    api,
    fixed,
    monthly: bills.length ? fixed + api : null,
    sources: [...new Set([...rows, ...bills].map((r) => r.source))],
    unbilled: [
      ...new Set(
        rows
          .filter((r) => !bills.some((b) => b.source === r.source))
          .map((r) => r.source),
      ),
    ],
  };
}
export type Summary = ReturnType<typeof summarize>;
