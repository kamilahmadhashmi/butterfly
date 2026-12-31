import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  async function accessibility() {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    assert.deepEqual(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) })), []);
  }
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(process.env.APP_URL || "http://127.0.0.1:3246");
  await page.getByRole("button", { name: "Import data", exact: true }).click();
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const raw = ["Month;Revenue;Expenses", ...months.map(m => m + ";10;8"),
    "Month;Revenue;Expenses", ...months.map(m => m + ";20;12")].join("\n");
  await page.getByLabel("Source document").setInputFiles({
    name: "two-tables.csv", mimeType: "text/csv", buffer: Buffer.from(raw),
  });
  await page.getByText("Select a table from the source", { exact: true }).click();
  await accessibility();
  await page.getByRole("button", { name: /Use suggested table 2/ }).click();
  await page.getByText(/12 months detected/).waitFor();
  await page.getByText("Review extracted amounts in ₹ lakh").click();
  assert.equal(await page.getByLabel("Jan receipts").inputValue(), "20");
  await page.getByRole("button", { name: "Close import" }).count().then(async n => {
    if (n) await page.getByRole("button", { name: "Close import" }).click();
    else await page.keyboard.press("Escape");
  });
  await page.getByRole("button", { name: "Lab", exact: true }).first().click();
  await page.getByRole("button", { name: "Operations", exact: true }).click();
  await page.getByText("Custom relationship graph", { exact: true }).click();
  await page.getByRole("button", { name: "Add relationship" }).click();
  await page.getByRole("combobox", { name: "Output driver" }).selectOption("price");
  await page.getByRole("button", { name: "Apply relationship graph" }).click();
  await page.getByText("Relationship sensitivity", { exact: true }).click();
  await page.getByRole("button", { name: "Run sensitivity check" }).click();
  await page.getByText(/Baseline weight/).waitFor();
  await accessibility();
  await page.getByText("Departments and shared resources", { exact: true }).click();
  await page.getByLabel(/Allocation/).first().selectOption("Fair share");
  await page.getByRole("button", { name: "Apply departments" }).click();
  await page.getByText("Advanced multi-variable optimization", { exact: true }).click();
  await page.getByLabel(/Search method/).selectOption("adaptive");
  await page.getByLabel(/Evaluation budget/).selectOption("512");
  await page.getByRole("button", { name: "Add decision" }).click();
  await page.getByRole("button", { name: "Add decision" }).click();
  await page.getByRole("button", { name: "Run multi-variable search" }).click();
  await page.getByText(/Sampled results/).waitFor({ timeout: 90000 });
  await accessibility();
  assert.deepEqual(errors, []);
  console.log("Multi-table import, sensitivity, fair share and five-axis adaptive search passed.");
} finally { await browser.close(); }
