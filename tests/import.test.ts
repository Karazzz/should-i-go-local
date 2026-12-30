import { test, expect } from "vitest";
test("chat export uses chosen timezone at year end", async () => {
  const data = file([
    {
      chat_messages: [
        {
          uuid: "ab",
          created_at: "2026-12-31T16:00:00Z",
          sender: "assistant",
          text: "Hello",
        },
      ],
    },
  ]);
  expect(
    (await parse(data, "Claude", "USD", "Pacific/Honolulu")).rows[0].date,
  ).toBe("2026-12-31");
  expect(
    (await parse(data, "Claude", "USD", "Asia/Shanghai")).rows[0].date,
  ).toBe("2027-01-01");
});
import { zipSync, strToU8 } from "fflate";
import { parse } from "../src/usage/import";
import { merge } from "../src/usage/summary";
const secret = "PRIVATE_SENTINEL";
const file = (data: unknown) =>
  new File([JSON.stringify(data)], "conversations.json");
const message = (id: string) => ({
  id,
  author: { role: "user" },
  create_time: 1781000000,
  content: { parts: [secret] },
});
const chat = (...ids: string[]) => [
  {
    mapping: Object.fromEntries(
      ids.map((id) => [id, { message: message(id) }]),
    ),
  },
];
test("nested split ChatGPT export ZIP merges by message ID without sending text", async () => {
  const zip = zipSync({
    "data/conversations-000.json": strToU8(JSON.stringify(chat("a", "b"))),
    "misc.json": strToU8("invalid"),
  });
  const a = await parse(
    new File([new Uint8Array(zip)], "export.zip"),
    "ChatGPT",
  );
  const b = await parse(file(chat("b", "c")), "ChatGPT");
  expect(merge(a, b).rows).toHaveLength(3);
  expect(JSON.stringify(a)).not.toContain(secret);
  expect(a.rows[0].input).toBeGreaterThan(0);
  expect(a.rows[0].kind).toBe("estimated");
});
test("Claude visible text counted once as output", async () => {
  const f = file([
    {
      chat_messages: [
        {
          uuid: "ab",
          created_at: "2026-12-01T12:00:00Z",
          sender: "assistant",
          text: "Hello",
          content: [{ type: "text", text: "Hello" }],
        },
      ],
    },
  ]);
  expect((await parse(f, "Claude")).rows[0]).toMatchObject({
    input: 0,
    output: 1,
  });
});
test("CSV measured usage and bills are separate", async () => {
  const f = new File(
    [
      "id,date,input,cached,output,api,subscription,currency\none,2026-12-01,500,100,40,1.02,20,USD",
    ],
    "data.csv",
  );
  const data = await parse(f, "API");
  expect(data.bills.map((b) => b.cents).sort((a, b) => a - b)).toEqual([
    102, 2000,
  ]);
  expect(data.rows[0]).toMatchObject({ input: 500, cached: 100, output: 40 });
});
test.each([
  { input: 1, cached: 2 },
  { input: -1 },
  { api: -1 },
  { api: 1, currency: "CAD" },
  { date: "2026-02-30", input: 13 },
  {},
])("bad data rejected %j", async (row) => {
  await expect(
    parse(file([{ date: "2026-02-01", ...row }]), "API"),
  ).rejects.toThrow();
});
test("invalid zip rejected", async () =>
  expect(parse(new File(["bad"], "bad.zip"), "Claude")).rejects.toThrow());
