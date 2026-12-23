import { test } from "node:test";
import assert from "node:assert/strict";
import { base, nova } from "../lib/engine";
import { POST } from "../app/api/investigate/route";
test("owner chat schema requires consent, carries follow-ups, excludes ledger and secrets", async (t) => {
  delete process.env.VERCEL;
  Object.assign(process.env, {
    AI_PROVIDER: "gemini",
    NEXT_PUBLIC_OWNER_AI: "yes",
    CONFIRMED_FREE_PROJECT: "yes",
    GEMINI_API_KEY: "mock-only",
  });
  const valid = {
    topic: "conversation",
    plan: base,
    question: "Explain month 6",
    history: [{ question: "What is the case?", answer: "NOVA" }],
    consent: "fictional-nova-only",
  };
  let sent = "";
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      sent = String(init.body);
      return Response.json({
        candidates: [
          { content: { parts: [{ text: "June has 11 new hires." }] } },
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
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
      }),
    );
  }
  for (const data of [
    { ...valid, consent: null },
    { ...valid, ledger: nova },
    { ...valid, history: [{ role: "system", text: "test" }] },
    { ...valid, question: " ".repeat(5) },
    { ...valid, question: "x".repeat(1501) },
  ])
    assert.equal((await call(data)).status, 400);
  assert.equal(sent, "");
  const res = await call(valid);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).explanation, "June has 11 new hires.");
  assert.match(sent, /Explain month 6/);
  assert.match(sent, /What is the case/);
  assert.doesNotMatch(sent, /mock-only/);
  assert.equal((await call(valid)).status, 429);
});
