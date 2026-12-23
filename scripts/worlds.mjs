import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const p = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: width === 390 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    await p.goto(process.env.APP_URL || "http://127.0.0.1:3243");
    const click = (name) =>
      p
        .getByRole("button", { name, exact: typeof name === "string" })
        .first()
        .click();
    const open = async () => {
      await p.waitForTimeout(1400);
      await click("Lab");
      await p.locator(".worlds").waitFor();
    };
    await open();
    await p.getByText(/Organisations & version history/).click();
    await click("Save checkpoint");
    await p.getByText("Saved on this device.").waitFor();
    await p.getByText(/Organisations & version history/).click();
    const download = p.waitForEvent("download");
    await click("Export experiment");
    const json = await (await download).path();
    p.on("dialog", (d) => d.accept());
    await p.locator(".worlds input[type=file]").setInputFiles(json);
    await click(/Fork reality/);
    await click("Remove leaf");
    await click("Undo removal");
    await click(/Fork reality/);
    await click("Focus month");
    await click("Show full year");
    await click(/Rewind/);
    await p.waitForTimeout(510);
    assert.ok(Number(await p.getByLabel("Inspect month").inputValue()) < 11);
    await click("Pause");
    await p.getByLabel("External shock").selectOption({ label: "Recession" });
    for (const tab of [
      "Domino effect",
      "Stress & regret",
      "Investigator",
      "Dossier",
      "Review room",
      "Operations",
      "Multiverse",
    ]) {
      await p.locator(".worlds .tabs").getByText(tab, { exact: true }).click();
      if (tab === "Investigator") {
        await p
          .getByLabel("Ask the lab")
          .fill("which strategy is most resilient");
        await click("Match question with MiniLM");
        await p
          .getByText(/MiniLM match · Lowest worst-case regret/)
          .waitFor({ timeout: 55000 });
        await p.getByText("Reconstruct a case from monthly notes").click();
        await p.getByLabel("Monthly notes").fill(
          "Opening cash 240\n" +
            "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
              .split(" ")
              .map((m) => m + " earned 8 spent 20")
              .join("\n"),
        );
        await click("Extract figures");
        await p.getByText("Use reviewed case").waitFor();
        await p.getByText("Challenge my assumptions", { exact: true }).click();
        await p
          .getByLabel("Ask the lab")
          .fill("Hire 4 in July, raise 20, price +5");
        await click("Investigate");
        await click("Fork proposal");
      }
      if (tab === "Dossier") {
        await p.getByText("Which decision holds up?").waitFor();
        assert.ok((await p.pdf({ format: "A4" })).length > 10000);
      }
      if (tab === "Review room")
        await p.getByText("Live studio", { exact: true }).waitFor();
      if (tab === "Operations") {
        await p.getByLabel("Business model").selectOption("Services");
        await click("Compare workforce plans");
        await p.getByText(/Plans where no other tested option/).waitFor();
        await p
          .getByText("Estimate an intervention with a comparison group")
          .click();
        await p
          .getByLabel("Comparison group")
          .fill("8 9 10 12 14 15 16 17 19 20 21 23");
        await p.getByText(/Difference in differences/).waitFor();
      }
      if (tab === "Multiverse" && process.env.LAB_SCREENSHOTS) {
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.screenshot({
          path: process.env.LAB_SCREENSHOTS + "/world-" + width + ".png",
        });
      }
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      assert.ok(overflow <= 2, tab + " overflow " + overflow);
    }
    await p.reload();
    await open();
    await p
      .locator(".worlds")
      .getByText("Investigator proposal", { exact: false }).filter({visible:true})
      .first()
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(width, "Lab passed");
    await p.close();
  }
} finally {
  await browser.close();
}

