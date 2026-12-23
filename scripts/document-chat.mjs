import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
const book = Buffer.from(
  zipSync({
    "xl/workbook.xml": strToU8(
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        [1, 2]
          .map(
            (i) =>
              '<sheet name="Sheet' +
              i +
              '" sheetId="' +
              i +
              '" r:id="rId' +
              i +
              '"/>',
          )
          .join("") +
        "</sheets></workbook>",
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        [1, 2]
          .map(
            (i) =>
              '<Relationship Id="rId' +
              i +
              '" Target="worksheets/sheet' +
              i +
              '.xml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"/>',
          )
          .join("") +
        "</Relationships>",
    ),
    ...Object.fromEntries(
      [1, 2].map((i) => [
        "xl/worksheets/sheet" + i + ".xml",
        strToU8(
          '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
            Array.from(
              { length: i === 1 ? 1 : 12 },
              (_, j) =>
                '<row r="' +
                (j + 1) +
                '"><c r="A' +
                (j + 1) +
                '" t="inlineStr"><is><t>2025-' +
                String(j + 1).padStart(2, "0") +
                '-01</t></is></c><c r="B' +
                (j + 1) +
                '"><v>12</v></c><c r="C' +
                (j + 1) +
                '"><v>9</v></c></row>',
            ).join("") +
            "</sheetData></worksheet>",
        ),
      ]),
    ),
  }),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const p = await b.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    let requests = 0;
    p.on("request", (r) => {
      if (r.url().includes("/api/investigate")) requests++;
    });
    await p.goto(process.env.APP_URL);
    await p.waitForTimeout(1500);
    await p.getByRole("button", { name: "Import data" }).click();
    await p
      .getByLabel("Source document")
      .setInputFiles({
        name: "Test.xlsx",
        mimeType: "application/octet-stream",
        buffer: book,
      });
    await p.getByLabel("Worksheet number").fill("2");
    await p.getByText("Read worksheet", { exact: true }).click();
    await p.getByText(/12 months detected/).waitFor();
    await p.getByLabel("Opening cash (₹ lakh)").fill("50");
    await p.getByText("Ask Gemini about this document").click();
    await p.getByText(/December ledger.*86L/).waitFor();
    await p.getByText("Prepare a cash summary").click();
    const send = p.getByRole("button", { name: "Send to Gemini" });
    assert.ok(await send.isDisabled());
    await p.getByRole("checkbox", { name: /I reviewed/ }).check();
    assert.ok(await send.isEnabled());
    await p.getByLabel("Opening cash (₹ lakh)").fill("51");
    await p.getByText("Ask Gemini about this document").click();
    assert.ok(
      !(await p.getByRole("checkbox", { name: /I reviewed/ }).isChecked()),
    );
    assert.equal(requests, 0);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2,
      ),
    );
    console.log(
      width,
      "second worksheet, preview, consent reset and local-only review passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
