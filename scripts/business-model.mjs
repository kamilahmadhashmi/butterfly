import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(60000);
  await page.goto(process.env.APP_URL || "http://127.0.0.1:3109", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.locator('main[data-ready="true"]').waitFor();
  await page
    .getByRole("button", { name: "Open simulator", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Business model settings", exact: true })
    .click();
  await page.getByLabel("Monthly payroll for 11 hires (₹ lakh)").fill("20");
  await page.getByRole("button", { name: "Apply model settings" }).click();
  await page
    .getByRole("dialog", { name: "Business model settings" })
    .waitFor({ state: "hidden" });
  await page.reload();
  await page.locator('main[data-ready="true"]').waitFor();
  await page.getByRole("button", { name: "Simulator", exact: true }).click();
  await page
    .getByRole("button", { name: "Business model settings", exact: true })
    .click();
  assert.equal(
    await page.getByLabel("Monthly payroll for 11 hires (₹ lakh)").inputValue(),
    "20",
  );
  await page.getByRole("button", { name: "Close" }).click();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 2,
    ),
  );
  await page.close();
  console.log("Business model settings and persistence passed");
} finally {
  await browser.close();
}
