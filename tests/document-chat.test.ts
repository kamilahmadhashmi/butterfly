import test from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/investigate/route";
import { base, months } from "../lib/engine";
import { extractTable } from "../lib/tables";
test("document extraction validates years, dates, currency and columns", () => {
  const raw = [
    "Date;Operating costs;Gross sales",
    ...months.map(
      (_, i) => "2025-" + String(i + 1).padStart(2, "0") + "-01;9;12",
    ),
  ].join("\n");
  const result = extractTable(raw);
  assert.equal(result.year, "2025");
  assert.deepEqual(result.totals, [144, 108]);
  assert.throws(() => extractTable(raw.replace("2025-02", "2026-02")));
  assert.throws(() => extractTable(raw.replace("02-01", "02-31")));
  assert.throws(() =>
    extractTable(raw.replace("Gross sales", "Gross sales (crore)")),
  );
  assert.equal(
    extractTable(raw.replace("Gross sales", "Gross sales (crore)"), 100)
      .totals[0],
    14400,
  );
});
test("document chat requires consent and excludes raw input and identifying fields", async (t) => {
  const old = { ...process.env };
  t.after(() => {
    process.env = old;
  });
  delete process.env.VERCEL;
  Object.assign(process.env, {
    NEXT_PUBLIC_OWNER_AI: "yes",
    AI_PROVIDER: "gemini",
    GEMINI_API_KEY: "test-only",
    CONFIRMED_FREE_PROJECT: "yes",
  });
  let sent = "";
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      sent = String(init.body);
      return Response.json({
        candidates: [
          { content: { parts: [{ text: "Closing cash is 86 lakh." }] } },
        ],
      });
    },
  );
  const figures = {
    opening: 50,
    income: Array(12).fill(12),
    cost: Array(12).fill(9),
  };
  const valid = {
    topic: "document",
    plan: base,
    figures,
    consent: "reviewed-nonconfidential-figures",
    question: "What is closing cash?",
    history: [],
  };
  const call = (v: unknown) => {
    const body = JSON.stringify(v);
    return POST(
      new Request("http://localhost:3243/api/investigate", {
        method: "POST",
        body,
        headers: {
          host: "localhost:3243",
          origin: "http://localhost:3243",
          "content-length": String(Buffer.byteLength(body)),
          "content-type": "application/json",
        },
      }),
    );
  };
  for (const patch of [
    { consent: undefined },
    { consent: "fictional-nova-only" },
    { file: "private" },
    { figures: { ...figures, label: "private" } },
    { figures: { ...figures, income: [1] } },
  ])
    assert.equal((await call({ ...valid, ...patch })).status, 400);
  assert.equal(sent, "");
  assert.equal((await call(valid)).status, 200);
  assert.match(sent, /totalReceipts.{1,4}144/);
  assert.match(sent, /cash.{1,4}86/);
  assert.doesNotMatch(sent, /private|test-only|NOVA/);
});
