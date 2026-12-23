import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 930 },
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(process.env.APP_URL?.startsWith("https:") ? 45000 : 5500);
  p.on("pageerror", (e) => console.log("error", e.message));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status());
  });
  const click = async (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const shot = async (id) =>
    p.screenshot({ path: "test-results/" + id + ".png" });
  await p.goto(process.env.APP_URL || "http://127.0.0.1:3243");
  await p.waitForTimeout(1800);
  await shot("home");
  for (const width of [390, 320, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    console.log(
      width,
      await p.evaluate(() => document.documentElement.scrollWidth),
    );
    if (width === 390) await shot("mobile");
  }
  await click("Open simulator");
  await p.getByText("₹56L", { exact: true }).first().waitFor();
  await p.waitForTimeout(400);
  await shot("studio");
  const scan = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  console.log(
    "axe",
    scan.violations.map((v) => [v.id, v.nodes[0].html.slice(0, 100)]),
  );
  await click("Uncertainty");
  await p.getByText("P5 cash").waitFor();
  await click("Monthly data");
  assert.equal(await p.locator("tbody tr").count(), 12);
  await click("Save branch");
  await click("Save locally");
  await click("Reverse search");
  await p.locator(".option").first().click();
  await click("Investigator");
  await p.getByLabel("Decision phrase").fill("freeze recruitment");
  await click("Suggest a decision");
  await p.waitForFunction(
    () => !document.querySelector(".message").innerText.includes("Loading"),
    null,
    { timeout: process.env.APP_URL?.startsWith("https:") ? 180000 : 35000 },
  );
  console.log("ai", await p.locator(".message").innerText());
  await p.getByText("Apply preview").waitFor();
  await click("Close");
  await click("Import data");
  p.on("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles({
    name: "sample.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
        .split(" ")
        .map((x) => x + ",8,20")
        .join("\n"),
    ),
  });
  await p.getByLabel("Opening cash (₹ lakh)").fill("240");
  await click("Use reviewed ledger");
  await p.getByRole("heading", { name: "sample" }).waitFor();
  await p.reload();
  await p.getByRole("heading", { name: "sample" }).waitFor();
  console.log("smoke passed");
} finally {
  await browser.close();
}
