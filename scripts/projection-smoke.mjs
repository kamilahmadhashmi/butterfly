import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    const open = async () => {
      await page
        .getByRole("button", { name: "Lab", exact: true })
        .first()
        .click();
      await page
        .getByRole("button", { name: "Operations", exact: true })
        .click();
      await page.getByRole("heading", { name: "Projection studio" }).waitFor();
    };
    await page.goto(process.env.APP_URL || "http://127.0.0.1:3243");
    await page.waitForFunction(() => !!localStorage.getItem("butterfly-v1"));
    await open();
    await page.getByText("Edit business drivers", { exact: true }).click();
    await page.getByRole("spinbutton", { name: "Monthly demand growth %" }).fill("2");
    await page.getByRole("button", { name: "Apply branch changes" }).click();
    await page
      .getByRole("button", { name: "Fork branch", exact: true })
      .click();
    await page.getByRole("spinbutton", { name: "Price change %" }).fill("5");
    await page.getByRole("button", { name: "Apply branch changes" }).click();
    await page.getByRole("combobox", { name: /Horizon/ }).selectOption("60");
    await page.getByRole("button", { name: "Apply calendar" }).click();
    await page
      .getByText("Search staff and price decisions", { exact: true })
      .click();
    await page.getByRole("button", { name: "Run search" }).click();
    await page.getByText(/99 checked/).waitFor();
    const studio = page.getByRole("region", { name: "Projection studio" });
    await studio.getByRole("button", { name: "Undo", exact: true }).click();
    await studio.getByRole("button", { name: "Redo", exact: true }).click();
    const snapshot = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("butterfly-projection-v1")),
    );
    assert.equal(snapshot.months, 60);
    assert.equal(snapshot.branches[1].drivers.price, 5);
    assert.equal(snapshot.branches[0].drivers.growth, 2);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export projection JSON" }).click();
    const json = await download;
    assert.equal(json.suggestedFilename(), "butterfly-projection.json");
    const jsonPath = await json.path();
    assert.equal(JSON.parse(await readFile(jsonPath, "utf8")).months, 60);
    const csvDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export monthly CSV" }).click();
    const csv = await csvDownload;
    assert.equal(csv.suggestedFilename(), "butterfly-projection.csv");
    assert.equal((await readFile(await csv.path(), "utf8")).trim().split(/\r?\n/).length, 61);
    await page.evaluate(() => {
      const open = window.open.bind(window);
      window.open = (...args) => {
        const popup = open(...args);
        if (popup) popup.print = () => {};
        return popup;
      };
    });
    const popupEvent = page.waitForEvent("popup");
    await page.getByRole("button", { name: "Print / save projection PDF" }).click();
    const popup = await popupEvent;
    await popup.getByText(/SHA-256 [a-f0-9]{64}/).waitFor();
    assert.equal(await popup.locator("tbody tr").count(), 60);
    await popup.close();
    await page.getByLabel("Import projection JSON").setInputFiles(jsonPath);
    await page.getByText("Projection saved on this device.").waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      true,
    );
    await page.reload();
    await open();
    assert.equal(
      await page.getByRole("combobox", { name: /Horizon/ }).inputValue(),
      "60",
    );
    assert.deepEqual(errors, []);
    console.log(
      width +
        "px · projection editing, branching, search, undo, export and persistence passed",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
