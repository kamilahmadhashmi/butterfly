import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height] of [
    [390, 844],
    [1366, 768],
    [360, 800],
    [768, 1024],
    [1920, 1080],
    [2560, 1440],
  ]) {
    if (process.env.CHECK_WIDTH && Number(process.env.CHECK_WIDTH) !== width)
      continue;
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
    });
    await page.addInitScript(() => {
      window.metrics = { cls: 0, lcp: 0 };
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => {
          if (!e.hadRecentInput) window.metrics.cls += e.value;
        }),
      ).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => (window.metrics.lcp = e.startTime)),
      ).observe({ type: "largest-contentful-paint", buffered: true });
    });
    const click = (name) => {
      console.log(width, name);
      return page
        .getByRole("button", { name, exact: typeof name === "string" })
        .first()
        .click();
    };
    const label = (name) =>
      [
        "Active branch",
        "Decision month",
        "Event 2",
        "Demand response",
      ].includes(name)
        ? page.getByRole("combobox", { name })
        : page.getByLabel(name);
    const fit = async (title) =>
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 2,
        ),
        title + " overflow",
      );
    await page.goto(process.env.APP_URL);
    await page.waitForTimeout(2000);
    await fit("home");
    await click("Lab");
    await page.locator(".worlds").waitFor();
    await click("3D multiverse");
    await page.locator(".space canvas").waitFor();
    await page.locator(".space span").first().waitFor();
    await label("Decision month").selectOption("6");
    await click("Branch at Jul");
    await click("Zoom in");
    await click("Reset camera");
    await fit("space");
    if (process.env.LAB_SCREENSHOTS && [390, 1366].includes(width))
      await page.locator(".space").screenshot({
        path: process.env.LAB_SCREENSHOTS + "/universe" + width + ".png",
      });
    await click("Undo");
    assert.equal(await label("Active branch").locator("option").count(), 1);
    await click("Redo");
    assert.equal(await label("Active branch").locator("option").count(), 2);
    await click("Domino effect");
    await page.getByText("Fragility map", { exact: true }).waitFor();
    await fit("drivers");
    await click("Stress & regret");
    await page.getByText(/Layer disruptions/).click();
    await click("Add disruption");
    await click("Add disruption");
    await label("Event 2").selectOption("Cost spike");
    await page.getByText("Trial distributions").click();
    await label("Demand response").selectOption("Fixed");
    await fit("stress");
    await click("Branch goals");
    await page.getByText("Reverse search · active branch").waitFor();
    await fit("search");
    if ([390, 1366].includes(width)) {
      await click("Investigator");
      await page.getByText(/Reconstruct a case/).click();
      await label("Narrative document").setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from(
          "We started January with ₹2.4 crore. We hired eleven engineers in June.",
        ),
      });
      await page.getByText(/Opening cash · 240 L/).waitFor();
      await label("Ask the lab").fill("borrow 20 in June, outsource 3");
      await click("Investigate");
      await click("Fork proposal");
      await click("Dossier");
      await page.getByText("December cash bridge").waitFor();
      await fit("dossier");
      const download = page.waitForEvent("download");
      await click("Download audit JSON");
      const file = await (await download).path();
      const audit = JSON.parse(await readFile(file, "utf8"));
      assert.equal(audit.experiment.branches[audit.index].p.loan, 20);
      assert.equal(audit.experiment.branches[audit.index].p.events.length, 2);
      page.on("dialog", (d) => d.dismiss());
      await page.getByText("Verify an audit file").click();
      await label("Verify report").setInputFiles(file);
      await page.getByText(/Verified · /).waitFor();
      assert.ok((await page.pdf({ format: "A4" })).length > 10000);
      await click("Review room");
      await page.getByText("Live studio", { exact: true }).waitFor();
      await fit("review");
    }
    assert.deepEqual(errors, []);
    console.log(width, "passed", await page.evaluate(() => window.metrics));
    await page.close();
  }
} finally {
  await browser.close();
}
