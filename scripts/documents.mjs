import { chromium } from "@playwright/test";
import { zipSync, strToU8 } from "fflate";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  const url = process.env.APP_URL || "http://127.0.0.1:3243";
  p.on("request", (r) => {
    if (r.url().startsWith("http") && !r.url().startsWith(url))
      console.log("External request", r.url().split("?")[0]);
  });
  await p.goto(url);
  const csv = await p.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 105;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 600, 105);
    ctx.fillStyle = "black";
    ctx.font = "46px Arial";
    ctx.fillText("January 2026", 20, 68);
    return canvas.toDataURL();
  });
  const pdf = await p.pdf({ pageRanges: "1" });
  const files = {
    "xl/workbook.xml":
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Test" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet"/></Relationships>',
    "xl/worksheets/sheet1.xml":
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Jan</t></is></c><c r="B1"><v>20</v></c></row></sheetData></worksheet>',
  };
  const xlsx = Buffer.from(
    zipSync(
      Object.fromEntries(
        Object.entries(files).map(([k, v]) => [k, strToU8(v)]),
      ),
    ),
  );
  await p.getByText("Import data").first().click();
  const errs = [];
  for (const [name, buffer, expected] of [
    ["scan.png", Buffer.from(csv.split(",")[1], "base64"), /2026/],
    ["records.xlsx", xlsx, /Jan/],
    ["page.pdf", pdf, /NOVA|BUTTERFLY/i],
  ]) {
    await p
      .locator("input[type=file]")
      .setInputFiles({
        name,
        mimeType: name.includes("png")
          ? "image/png"
          : "application/octet-stream",
        buffer,
      });
    await p.waitForFunction(
      () =>
        document.querySelector(".message")?.innerText.length > 0 &&
        !document.querySelector("input[type=file]").disabled,
      null,
      { timeout: 30000 },
    );
    const value = await p.locator("textarea").inputValue();
    console.log(
      name,
      value.slice(0, 65),
      await p.locator(".message").innerText(),
    );
    if (!expected.test(value)) errs.push(name);
  }
  assert.deepEqual(errs, []);
  const denied = process.env.TEST_PRIVATE_ARCHIVE === "yes" ? 403 : 404;
  assert.equal((await p.request.get(url + "/api/archive")).status(), denied);
  assert.equal(
    (await p.request.post(url + "/api/investigate", { data: {} })).status(),
    403,
  );
  console.log("Document import and anonymous access tests passed");
} finally {
  await b.close();
}

