import { test } from "node:test";
import assert from "node:assert/strict";
import { months, base, cancel, nova } from "../lib/engine";
import { interpret } from "../lib/decisions";
import { extractTable } from "../lib/tables";
import { POST } from "../app/api/investigate/route";
import { GET } from "../app/api/archive/route";
test("AI request excludes arbitrary text and imported records", async (t) => {
  const env = {
    NEXT_PUBLIC_OWNER_AI: "yes",
    AI_PROVIDER: "gemini",
    CONFIRMED_FREE_PROJECT: "yes",
    GEMINI_API_KEY: "test-only",
  };
  const prior = Object.fromEntries(
    [...Object.keys(env), "VERCEL"].map((k) => [k, process.env[k]]),
  );
  Object.assign(process.env, env);
  delete process.env.VERCEL;
  t.after(() => {
    for (const [k, v] of Object.entries(prior)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  let sent = "";
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      sent = String(init.body);
      return Response.json({
        candidates: [
          {
            content: { parts: [{ text: "This ensures financial stability." }] },
          },
        ],
      });
    },
  );
  function call(data: unknown) {
    const body = JSON.stringify(data);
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
  }
  const valid = { plan: cancel, topic: "risk" };
  for (const data of [
    { ...valid, question: "private text" },
    { ...valid, ledger: nova },
    { ...valid, topic: "untrusted" },
    { ...valid, plan: { ...cancel, label: "secret" } },
  ]) {
    assert.equal((await call(data)).status, 400);
  }
  assert.equal(sent, "");
  assert.equal((await call(valid)).status, 503);
  assert.match(sent, /NOVA/);
  assert.doesNotMatch(sent, /test-only|private text|secret/);
  assert.equal((await call(valid)).status, 429);
});
test("reordered spreadsheet columns, extra fields, summary and units", () => {
  const result = extractTable(
    [
      "Report 2026",
      "Month\tSegment\tTotal expenses\tRevenue",
      ...months.map((m) => m + "\tA\t₹1,00,000\t2,50,000").reverse(),
      "Total\tA\t12\t30",
    ].join("\n"),
    1e-5,
  );
  assert.deepEqual(result.totals, [30, 12]);
  assert.deepEqual(result.values[0], [2.5, 1]);
});
test("transposed tables, OCR spacing and invalid rows", () => {
  const row = months.map((m, i) => m + " " + (i + 1) + " 5");
  assert.equal(
    extractTable(["Month Revenue Expenses", ...row].join("\n")).totals[0],
    78,
  );
  const table = [
    "Metric," + months.join(","),
    "Sales," + nova.income.join(","),
    "Costs," + nova.cost.join(","),
  ].join("\n");
  assert.equal(extractTable(table).values[11][1], 42);
  for (const invalid of [
    [...row, row[0]],
    row.slice(1),
    [...row.slice(1), "Jan -12 5"],
    [...row.slice(1), "Jan a b"],
  ])
    assert.throws(() => extractTable(invalid.join("\n")));
});
test("multi-part scenario and local calculations", () => {
  const result = interpret(
    "Hire four in July, marketing ₹3L, launch in October",
    cancel,
    nova,
  );
  assert.deepEqual(result?.p, {
    hires: 4,
    start: 6,
    budget: 3,
    launch: 9,
    loss: 3,
  });
  assert.match(
    interpret("What is our runway?", cancel, nova)!.answer,
    /4.7 months/,
  );
  assert.match(
    interpret("Show September revenue", cancel, nova)!.answer,
    /Sep closes/,
  );
  assert.equal(interpret("freeze recruitment", base, nova), null);
  assert.throws(() => interpret("hire 20", base, nova));
  assert.throws(() => interpret("hire 2, launch in August", base, nova));
});
test("public Gemini and archive calls fail closed", async () => {
  const req = new Request(
    "https://butterfly-nova-studio.vercel.app/api/investigate",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://attacker.invalid",
      },
      body: "{}",
    },
  );
  assert.equal((await POST(req)).status, 403);
  assert.ok([403, 404].includes((await GET(req)).status));
});
