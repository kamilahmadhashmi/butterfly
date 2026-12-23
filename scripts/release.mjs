import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
const url = process.env.APP_URL || "http://127.0.0.1:3243";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height, touch] of [
    [360, 780, true],
    [768, 1024, true],
    [1440, 900, false],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.name));
    p.on("response", (r) => {
      if (r.status() >= 400 && r.url().includes("/_next/"))
        errors.push("missing asset " + r.status());
    });
    p.setDefaultTimeout(40000);
    const click = async (name) => {
      console.log(width, name);
      const b = p.getByRole("button", { name, exact: true }).first();
      if (touch) await b.tap();
      else await b.click();
    };
    const layout = async () =>
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        true,
      );
    await p.goto(url);
    await p.waitForLoadState("load");
    assert.deepEqual(errors, []);
    await click("Open simulator");
    await p.getByText("₹56L", { exact: true }).first().waitFor();
    const timing = await p.evaluate(() => ({
      dom: Math.round(
        performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd,
      ),
      paint: Math.round(
        performance.getEntriesByName("first-contentful-paint")[0]?.startTime ||
          0,
      ),
      KB: Math.round(
        performance
          .getEntriesByType("resource")
          .reduce((n, r) => n + r.transferSize, 0) / 1000,
      ),
    }));
    await click("Sensitivity");
    await p.locator(".heat").waitFor();
    await layout();
    const cell = p.locator(".heat button[aria-pressed=false]").first();
    await cell.click();
    await click("Use this plan");
    if (!touch) {
      const report = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      console.log(
        "Sensitivity WCAG checks",
        report.violations.map((v) => [v.id, v.nodes.length]),
      );
    }
    await click("Investigator");
    await p.getByText("Ask Gemini a question").click();
    await p
      .getByLabel("NOVA question", { exact: true })
      .fill("Explain the fictional cash balance.");
    const send = p.getByRole("button", { name: "Send to Gemini" });
    assert.ok(await send.isDisabled());
    await p.getByLabel(/I agree to send/).check();
    assert.ok(await send.isEnabled());
    await click("Clear chat");
    assert.ok(await send.isDisabled());
    await p.getByText("Ask Gemini a question").click();
    await click("Hire 4 in July, marketing ₹3L, launch in October");
    await click("Suggest a decision");
    await p.getByText("Apply preview").waitFor();
    assert.match(await p.locator(".message").innerText(), /December cash/);
    await layout();
    await click("Close");
    await click("Import data");
    if (!touch) {
      const print = await ctx.newPage();
      const rows = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
        .split(" ")
        .map(
          (m) => "<tr><td>" + m + "</td><td>20</td><td>5</td><td>12</td></tr>",
        )
        .join("");
      await print.setContent(
        "<style>td,th{text-align:left;padding:6px 22px}</style><h1>Sales report</h1><table><tr><th>Month</th><th>Expenses</th><th>Staff</th><th>Revenue</th></tr>" +
          rows +
          "</table>",
      );
      const buffer = await print.pdf();
      await print.close();
      await p.getByLabel("Source document").setInputFiles({
        name: "report.pdf",
        mimeType: "application/pdf",
        buffer,
      });
      await p.getByText(/12 months detected/).waitFor({ timeout: 12000 });
      await p.getByText(/₹144L revenue.*₹240L expenses/).waitFor();
      console.log("PDF table extracted");
      await p.getByLabel("Company").fill("My company");
    }
    const raw = [
      "Metric," +
        "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").join(","),
      "Revenue," + Array(12).fill(15).join(","),
      "Expenses," + Array(12).fill(22).join(","),
    ].join("\n");
    await p.locator("textarea").fill(raw);
    await p.getByText(/12 months detected/).waitFor();
    await layout();
    p.once("dialog", (d) => d.accept());
    await p.getByLabel("Opening cash (₹ lakh)").fill("240");
    await click("Use reviewed ledger");
    await p.getByRole("heading", { name: "My company" }).waitFor();
    await click("Investigator");
    await p.getByLabel("Decision phrase").waitFor();
    assert.equal(await p.getByText(/with Gemini/).count(), 0);
    assert.equal(await p.getByText("Ask Gemini a question").count(), 0);
    assert.deepEqual(errors, []);
    console.log(width, timing, "passed");
    await ctx.close();
  }
  const api = await browser.newContext();
  for (const path of ["/api/investigate", "/api/archive"]) {
    const method = path.includes("archive") ? "GET" : "POST";
    const reply = await api.request.fetch(url + path, {
      method,
      headers: { origin: url, "content-type": "application/json" },
      ...(method === "POST"
        ? {
            data: {
              topic: "risk",
              plan: { hires: 0, budget: 5, start: 5, launch: 8, loss: 3 },
            },
          }
        : {}),
    });
    assert.equal(reply.status(), 403);
  }
  console.log("Anonymous API requests blocked");
} finally {
  await browser.close();
}
