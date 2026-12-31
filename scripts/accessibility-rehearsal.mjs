import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  async function scan(name) {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    console.log(
      name,
      JSON.stringify(
        result.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          count: v.nodes.length,
          examples: v.nodes.slice(0, 3).map((n) => n.target),
        })),
      ),
    );
    if (process.env.STRICT_A11Y === "yes")
      assert.equal(result.violations.length, 0);
  }
  await page.goto(process.env.APP_URL || "http://127.0.0.1:3245");
  await scan("Overview");
  const importButton = page.getByRole("button", {
    name: "Import data",
    exact: true,
  });
  await importButton.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  for (let i=0;i<5;i++) {
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(()=>document.activeElement === document.body || !!document.activeElement?.closest("dialog")));
  }
  await scan("Import dialog");
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("dialog").count(), 0);
  await page.getByRole("button", { name: "Lab", exact: true }).first().focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Operations", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Projection studio" }).waitFor();
  await scan("Projection studio");
  await page.getByText("Custom relationship graph", { exact: true }).focus();
  await page.keyboard.press("Enter");
  assert.equal(
    await page
      .getByText("Custom relationship graph", { exact: true })
      .evaluate((e) => e.parentElement.open),
    true,
  );
  await scan("Graph editor");
  await page.getByRole("button",{name:"Add relationship"}).focus();
  await page.keyboard.press("Enter");
  await scan("Relationship inputs");
  await page.getByText("Departments and shared resources",{exact:true}).focus();
  await page.keyboard.press("Enter");
  await scan("Department inputs");
  await page.getByText("Advanced multi-variable optimization",{exact:true}).focus();
  await page.keyboard.press("Enter");
  await scan("Optimization inputs");
  await page.getByRole("button", { name: /Watch decision replay/ }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Decision replay" });
  await dialog.waitFor();
  await scan("Replay dialog");
  await page.keyboard.press("Escape");
  assert.equal(await dialog.count(), 0);
  console.log("Keyboard dialog, navigation and disclosure checks passed.");
} finally {
  await browser.close();
}
