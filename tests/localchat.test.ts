import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
test("local drafts suppress repeated wording, unfamiliar numbers and incomplete answers", async () => {
  const source = readFileSync("public/chat.js", "utf8").replace(
    'await import("./ml/transformers.mjs")',
    "deps",
  );
  const results: { answer?: string; rejected?: boolean }[] = [];
  let content = "";
  const self = {} as { onmessage: (e: unknown) => Promise<void> };
  const deps = {
    env: { backends: { onnx: { wasm: {} } } },
    TextStreamer: class {},
    pipeline: async () => async () => [{ generated_text: [{ content }] }],
  };
  runInNewContext(source, {
    deps,
    self,
    location: { origin: "http://localhost" },
    postMessage: (m: object) => results.push(m),
  });
  async function send(answer: string) {
    content = answer;
    await self.onmessage({
      data: {
        facts: "Opening cash 100. Closing cash 50.",
        turns: [],
        question: "What changed?",
      },
    });
    return results.at(-1);
  }
  for (const bad of [
    "The company has a cash flow problem. The company has a cash flow problem.",
    "Cash was 123.",
    "December cash ($150) compared to opening cash ($100).",
    "December cash was 100.",
    "Sales ended at",
  ])
    assert.equal((await send(bad))?.rejected, true);
  assert.equal(
    (await send("Closing cash fell below the opening balance."))?.answer,
    "Closing cash fell below the opening balance.",
  );
});
