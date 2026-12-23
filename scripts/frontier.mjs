import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const p = await b.newPage({
      viewport: { width, height: 900 },
      reducedMotion: width === 390 ? "reduce" : "no-preference",
    });
    p.setDefaultTimeout(25000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const fit = async () =>
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 2,
        ),
      );
    await p.goto(process.env.APP_URL);
    await p.waitForTimeout(1800);
    await click("Lab");
    await p.getByText(/Compare all branches ·/).click();
    await p.getByLabel("Rank by").selectOption("cash");
    await p.locator(".prismRow svg").first().waitFor();
    await fit();
    await click("Branch goals");
    await p.getByText(/Explore trade-offs/).click();
    await p.getByText(/efficient plans/).waitFor();
    await fit();
    await p
      .getByRole("button", { name: /Fork trade-off/ })
      .first()
      .click();
    await p.getByText(/Compare all branches ·/).waitFor();
    await click("Stress & regret");
    await p.getByText(/500 paths stay above/).waitFor();
    await click("Investigator");
    await p.getByLabel("Ask the lab").fill("Show the calculation");
    await click("Investigate");
    await p.getByText(/December cash change versus/).waitFor();
    await p.getByText(/Reconstruct a case/).click();
    await p.getByLabel("Source amounts in").selectOption({ label: "Rupees" });
    await p.getByLabel("Monthly notes").fill(
      "Opening cash 20000000 rupees\n" +
        "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"
          .split(" ")
          .map((m) => m + " earned 200000 spent 300000")
          .join("\n"),
    );
    await click("Extract figures");
    assert.equal(
      await p
        .getByRole("spinbutton", { name: "Opening cash", exact: true })
        .inputValue(),
      "200",
    );
    await p.getByLabel("Jan income", { exact: true }).fill("5");
    await fit();
    p.once("dialog", (d) => d.accept());
    await click("Use reviewed case");
    await p.getByText(/Compare all branches ·/).waitFor();
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
