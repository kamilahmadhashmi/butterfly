import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
const titles = [
  "A single decision", "Back to the beginning", "Two paths diverge",
  "The domino effect", "The cash threshold", "Side by side", "A thousand futures",
  "The uncertainty band", "Inside the decision", "The closing balance",
  "A shock travels", "Back to history",
];
try {
  for (const reducedMotion of ["reduce", "no-preference"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(process.env.APP_URL || "http://127.0.0.1:3244");
    await page.getByRole("button", { name: "Lab", exact: true }).first().click();
    await page.getByRole("button", { name: /Watch decision replay/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    if (reducedMotion === "no-preference") {
      await dialog.getByRole("heading", { name: "Back to the beginning", exact: true }).waitFor({ timeout: 12000 });
      await dialog.getByRole("button", { name: "Pause replay" }).click();
    } else
      await dialog.getByRole("button", { name: "Play replay" }).waitFor();
    for (const [i, title] of titles.entries()) {
      await dialog.getByRole("combobox", { name: "Choose scene" }).selectOption(String(i));
      await dialog.getByRole("heading", { name: title, exact: true }).waitFor();
      await dialog.getByRole("img").waitFor();
      assert.ok(await dialog.locator("canvas").evaluate((c) => c.width > 0 && c.height > 0));
      await dialog.getByRole("slider", { name: "Scene progress" }).fill("0.5");
    }
    await dialog.getByRole("button", { name: "Previous" }).click();
    await dialog.getByRole("heading", { name: "A shock travels" }).waitFor();
    await dialog.getByRole("button", { name: "Next" }).click();
    await dialog.getByRole("button", { name: "Close replay" }).click();
    assert.deepEqual(errors, []);
    await page.close();
    console.log(reducedMotion + " · all 12 replay scenes and scrubbing passed");
  }
} finally {
  await browser.close();
}
