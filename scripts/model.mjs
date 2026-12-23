import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const server = createServer(async (req, res) => {
  if (req.url === "/") {
    res.setHeader("Content-Type", "text/html");
    res.end("<title>Model test</title>");
    return;
  }
  if (!/^\/(chat\.js|ml\/[a-zA-Z0-9.-]+)$/.test(req.url)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    req.url.endsWith(".wasm") ? "application/wasm" : "application/javascript",
  );
  try {
    res.end(await readFile("public" + req.url));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.on("console", (m) => {
    if (m.text().startsWith("status:")) console.log(m.text());
  });
  p.on("requestfailed", (r) =>
    console.log(r.url().split("?")[0].slice(0, 100), r.failure()?.errorText),
  );
  p.on("response", (r) => {
    if (!r.ok() && r.status() !== 302)
      console.log(r.status(), r.url().split("?")[0].slice(0, 120));
  });
  await p.goto("http://127.0.0.1:" + server.address().port);
  const result = await p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const w = new Worker("/chat.js", { type: "module" });
        const timer = setTimeout(() => reject(Error("model timeout")), 600000);
        let last = -1;
        w.onmessage = ({ data }) => {
          if (data.ready) console.log("status: model initialized");
          if (data.progress !== undefined && data.progress > last) {
            last = data.progress;
            if (last % 5 === 0) console.log("status: downloaded " + last + "%");
          }
          if (data.chunk) console.log("status: generated token");
          if (data.answer || data.error || data.rejected) {
            clearTimeout(timer);
            resolve(data);
          }
        };
        w.onerror = (e) => reject(Error(e.message));
        w.postMessage({
          facts: "Opening cash 100, closing cash 50, rising payroll.",
          summary:
            "Opening cash ₹100L. Receipts ₹150L, costs ₹200L, funding ₹0L. December cash ₹50L versus ₹40L historically. 5 hires in Jun. Stress scenario: None.",
          question:
            "Suggest a qualitative assumption to investigate without quoting any numbers.",
          turns: [],
        });
      }),
  );
  console.log(result);
  if (!result.answer) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
