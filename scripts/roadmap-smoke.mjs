import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const url = process.env.APP_URL || "http://127.0.0.1:3243";
const browser = await chromium.launch({channel: "chrome"});
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({viewport: {width, height: 900}, reducedMotion: "reduce"});
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.accept());
    await page.goto(url);
    await page.waitForFunction(() => !!localStorage.getItem("butterfly-v1"));
    await page.getByRole("button", {name:"Import data", exact:true}).click();
    const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
    await page.getByLabel("Source table · January–December").fill(months.map(m => `${m},12,9`).join("\n"));
    await page.getByLabel("Opening cash (₹ lakh)").fill("50");
    await page.getByLabel("Calendar year").fill("2024");
    await page.getByText("Review extracted amounts in ₹ lakh").click();
    await page.getByLabel("Jan receipts").fill("15");
    await page.getByRole("button", {name:"Use reviewed ledger"}).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("butterfly-v1") || "{}").ledger?.year === 2024);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("butterfly-v1")).ledger);
    assert.equal(saved.income[0], 15);
    assert.equal(saved.provenance.months[0].income.edited, true);
    await page.getByRole("button", {name:"Lab", exact:true}).first().click();
    await page.getByRole("button", {name:"Dossier", exact:true}).click();
    await page.getByText("Historical forecast check").waitFor();
    if (process.env.EXPECT_GEMINI === "yes") {
      await page.getByRole("button", {name: "Investigator", exact: true}).click();
      await page.getByText("Ask Gemini about this Lab branch").waitFor();
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    await page.reload();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("butterfly-v1") || "{}").ledger?.year === 2024);
    assert.deepEqual(errors, []);
    console.log(`${width}px · import, correction, year, persistence, dossier and layout passed`);
    await context.close();
  }
} finally {
  await browser.close();
}
