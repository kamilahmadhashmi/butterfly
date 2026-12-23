import { chromium } from "@playwright/test";
import sharp from "sharp";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 880 },
      reducedMotion: "no-preference",
    });
    page.on("pageerror", (e) => console.log(e.message));
    await page.goto(process.env.APP_URL || "http://127.0.0.1:3289", {
      timeout: 90000,
    });
    const el = page.locator(".wings");
    const snap = async (name) => {
      const png = await el.screenshot({
        path: "../../work/butterfly-" + width + name + ".png",
      });
      const { data, info } = await sharp(png)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let left = 0,
        right = 0;
      for (let i = 0; i < data.length; i += 3) {
        const x = ((i / 3) % info.width) / info.width,
          y = Math.floor(i / 3 / info.width) / info.height;
        if (data[i + 2] > 160 && data[i] > 80 && y > 0.12 && y < 0.88) {
          if (x < 0.35) left++;
          if (x > 0.65) right++;
        }
      }
      console.log(width, name, left, right);
      assert.ok(Math.min(left, right) > info.width * info.height * 0.001);
      return png;
    };
    const pause = page.getByRole("button", { name: "Pause butterfly" });
    const animate = page.getByRole("button", { name: "Animate butterfly" });
    if (width > 700) {
      await page.waitForFunction(
        () => document.querySelector(".figure > canvas")?.style.opacity === "0",
        undefined,
        { timeout: 60000 },
      );
      await page.waitForTimeout(700);
      const first = await snap("active");
      const offsets = await page.locator(".figure div canvas").evaluate((c) => {
        const a = c.getBoundingClientRect(),
          b = c.closest(".figure").getBoundingClientRect();
        return Math.hypot(
          a.x + a.width / 2 - (b.x + b.width / 2),
          a.y + a.height / 2 - (b.y + b.height / 2),
        );
      });
      assert.ok(offsets < 3, "WebGL canvas misaligned by " + offsets);
      await page.waitForTimeout(1000);
      assert.ok(!(await snap("late")).equals(first));
      await pause.click();
    } else await animate.waitFor();
    await page.waitForTimeout(650);
    await snap("static");
    if (width > 700) {
      await animate.click();
      await pause.waitFor();
      await page.waitForTimeout(1200);
      await snap("resume");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
