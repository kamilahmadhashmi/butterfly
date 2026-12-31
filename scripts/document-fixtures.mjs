import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const url = process.env.APP_URL || "http://127.0.0.1:3245";
  await page.goto(url);
  const source = await browser.newPage();
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const rows = months.map(
    (m, i) => `<tr><td>${m}</td><td>${i + 10}</td><td>${i + 20}</td></tr>`,
  );
  await source.setContent(`<style>body{font:18px Arial}td,th{padding:5px 32px;border:1px solid #777}table{border-collapse:collapse}.break{break-before:page}</style>
    <table><tr><th>Month</th><th>Revenue</th><th>Expenses</th></tr>${rows.slice(0, 6).join("")}</table>
    <div class="break"></div><table><tr><th>Month</th><th>Revenue</th><th>Expenses</th></tr>${rows.slice(6).join("")}</table>`);
  const pdf = await source.pdf({ format: "A4" });
  const scan = await source.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 1550;
    const x = c.getContext("2d");
    x.fillStyle = "#f4f2ec";
    x.fillRect(0, 0, c.width, c.height);
    x.translate(10, 8);
    x.rotate(0.008);
    x.fillStyle = "#333";
    x.font = "36px Arial";
    x.fillText("Month       Revenue       Expenses", 80, 85);
    "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
      .split(" ")
      .forEach((m, i) => {
        const y = 170 + i * 105;
        x.fillText(m, 80, y);
        x.fillText(String(i + 10), 410, y);
        x.fillText(String(i + 20), 790, y);
        x.strokeStyle = "#aaa";
        x.beginPath();
        x.moveTo(65, y + 20);
        x.lineTo(1000, y + 20);
        x.stroke();
      });
    return c.toDataURL().split(",")[1];
  });
  await source.close();
  await page.getByRole("button", { name: "Import data", exact: true }).click();
  const input = page.getByLabel("Source document");
  async function load(name, buffer, mimeType) {
    await input.setInputFiles({ name, buffer, mimeType });
    await page.waitForFunction(
      () =>
        !document.querySelector('input[aria-label="Source document"]').disabled,
      null,
      { timeout: 90000 },
    );
  }
  await load("financial-report.pdf", pdf, "application/pdf");
  await page.getByText(/12 months detected/).waitFor();
  assert.match(await page.getByLabel(/Source table/).inputValue(), /Revenue/);
  await load("scanned-ledger.png", Buffer.from(scan, "base64"), "image/png");
  await page.getByText(/12 months detected/).waitFor({ timeout: 90000 });
  await page.getByText("Review extracted amounts in ₹ lakh").click();
  assert.equal(await page.getByLabel("Jan receipts").inputValue(), "10");
  if (process.env.REAL_SCAN) {
    await load(
      "public-expenditure.png",
      await readFile(process.env.REAL_SCAN),
      "image/png",
    );
    const text = await page.getByLabel(/Source table/).inputValue();
    assert.match(text, /expend|account/i);
    assert.equal(await page.getByText(/12 months detected/).count(), 0);
    console.log(
      "Public expenditure scan: OCR readable; unsupported multi-table report correctly requires review.",
    );
  }
  if (process.env.REAL_PDF) {
    await load(
      "public-expenditure.pdf",
      await readFile(process.env.REAL_PDF),
      "application/pdf",
    );
    await page.getByLabel("PDF pages").fill("52");
    await page.getByRole("button", { name: "Retry with enhanced OCR" }).click();
    await page.waitForFunction(
      () =>
        !document.querySelector('input[aria-label="Source document"]').disabled,
      null,
      { timeout: 90000 },
    );
    const text = await page.getByLabel(/Source table/).inputValue();
    assert.match(text, /\[\[Page 52\]\]/);
    assert.match(text, /expend|account/i);
    console.log(
      "Public report: selected page 52 and retained its original page number.",
    );
  }
  console.log("Multi-page financial PDF and skewed scan passed.");
} finally {
  await browser.close();
}
