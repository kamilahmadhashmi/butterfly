import test from "node:test";
import assert from "node:assert/strict";
import { base, nova } from "../lib/engine";
import { calibrationReport } from "../lib/calibration";
import { impact } from "../lib/operations";
import { removeButterflyDeviceData, butterflyDeviceKeys } from "../lib/device";
import { initial } from "../lib/worlds";
import { POST } from "../app/api/investigate/route";

test("forecast selection does not use holdout observations", () => {
  const income = Array.from({ length: 12 }, (_, i) => 10 + i * 2);
  const ledger = { ...nova, income };
  const a = calibrationReport(ledger, "Receipts");
  assert.equal(a.selected.method, "Linear trend");
  assert.equal(a.selected.holdout, 0);
  const b = calibrationReport(
    { ...ledger, income: income.map((v, i) => (i >= 9 ? v + 100 : v)) },
    "Receipts",
  );
  assert.equal(b.selected.method, a.selected.method);
  assert.equal(b.selected.validation, a.selected.validation);
  assert.ok(b.selected.holdout > 0);
});

test("pre-period trend detects differing trends", () => {
  const control = Array(12).fill(10);
  const treated = control.map((v, i) => v + i + (i >= 6 ? 4 : 0));
  assert.equal(impact(treated, control, 6).pretrend, 1);
});

test("device removal leaves unrelated data untouched", () => {
  const items = new Map([
    ...butterflyDeviceKeys.map((k) => [k, "saved"] as const),
    ["other-app", "keep"],
  ]);
  removeButterflyDeviceData({
    removeItem: (key) => {
      items.delete(key);
    },
  });
  assert.deepEqual([...items], [["other-app", "keep"]]);
});

test("Lab Gemini validates consent and sends calculated figures without source identity", async (t) => {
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
          { content: { parts: [{ text: "Check the cash assumptions." }] } },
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
    topic: "lab",
    consent: "reviewed-nonconfidential-figures",
    plan: base,
    policy: initial(),
    figures,
    question: "What changes?",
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
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
      }),
    );
  };
  for (const change of [
    { consent: undefined },
    { figures: { ...figures, label: "private-name" } },
    { policy: { ...initial(), secret: "private-name" } },
    { plan: { ...base, hires: 0 } },
  ]) {
    assert.equal((await call({ ...valid, ...change })).status, 400);
  }
  assert.equal(sent, "");
  assert.equal((await call(valid)).status, 200);
  assert.match(sent, /calculated/);
  assert.doesNotMatch(sent, /private-name|test-only/);
});
