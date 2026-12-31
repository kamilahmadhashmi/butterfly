import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome", headless: false });
const context = await browser.newContext({ reducedMotion: "reduce" });
const page = await context.newPage();
await page.goto(process.env.APP_URL || "http://127.0.0.1:3245");
await page.evaluate(() => {
  document.title = "Butterfly accessibility rehearsal";
});
console.log(
  "Isolated accessibility window ready. Stop this process to close it.",
);
await new Promise((resolve) => {
  process.on("SIGINT", resolve);
  process.on("SIGTERM", resolve);
});
await browser.close();
