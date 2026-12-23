import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1366]) {
    const p = await browser.newPage({
      viewport: { width, height: 850 },
      reducedMotion: width === 390 ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url().split("?")[0]);
    });
    await p.goto(process.env.APP_URL);
    await p.waitForTimeout(1300);
    const click = (name) =>
      p
        .getByRole("button", { name, exact: typeof name === "string" })
        .first()
        .click();
    await click("Lab");
    await p.waitForTimeout(2200);
    if (!(await p.locator(".worlds").count())) {
      console.log((await p.locator("body").innerText()).slice(0, 350));
      await click("Lab");
    }
    await p.locator(".worlds").waitFor();
    await click(/Fork reality/);
    await p.getByLabel("External shock").selectOption("Recession");
    await click(/Watch decision replay/);
    const d = p.getByRole("dialog", { name: "Decision replay" });
    await d.waitFor();
    if (width === 1366) await click("Pause replay");
    for (let i = 0; i < 12; i++) {
      await d.getByLabel("Choose scene").selectOption(String(i));
      await p.waitForTimeout(120);
      assert.ok(await d.evaluate((x) => x.scrollWidth <= x.clientWidth + 2));
      assert.ok(
        await d.locator("canvas").evaluate(
          (c) =>
            c.width > 100 &&
            c
              .getContext("2d")
              .getImageData(0, 0, c.width, c.height)
              .data.some((x) => x > 100),
        ),
      );
      if (process.env.LAB_SCREENSHOTS && [0, 3, 7].includes(i))
        await d.screenshot({
          path:
            process.env.LAB_SCREENSHOTS + "/film" + width + "-" + i + ".png",
        });
    }
    await click("Play replay");
    await d
      .getByText("Back to the beginning", { exact: true })
      .waitFor({ timeout: 16000 });
    await p.waitForTimeout(300);
    await click("Pause replay");
    assert.ok(Number(await d.getByLabel("Scene progress").inputValue()) > 0);
    await d.getByLabel("Scene progress").press("Home");
    assert.equal(await d.getByLabel("Scene progress").inputValue(), "0");
    await p.keyboard.press("Escape");
    await d.waitFor({ state: "hidden" });
    await click("Investigator");
    await p.getByText(/Open-ended conversation/).click();
    await p.getByRole("button", { name: "Load & ask SmolLM2" }).waitFor();
    await p
      .getByLabel("Ask on device")
      .fill("Which is higher, opening or December cash?");
    await click("Load & ask SmolLM2");
    await p.getByText(/Calculated · Opening cash ₹240L/).waitFor();
    assert.deepEqual(errors, []);
    console.log(width, "replay passed");
    await p.close();
  }
} finally {
  await browser.close();
}
