import { readFile, writeFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { extractTable } from "../lib/tables";
import { ledgerSchema } from "../lib/engine";
const [source, opening, label, unit, mode] = process.argv.slice(2);
if (
  !source?.endsWith(".csv") ||
  !["rupees", "lakh", "crore"].includes(unit) ||
  !label ||
  !opening ||
  (mode && mode !== "--watch")
)
  throw Error(
    "Expected input.csv openingInLakh label rupees|lakh|crore [--watch]",
  );
const target = resolve("butterfly-feed-" + Date.now() + ".json");
let previous = "";
async function refresh() {
  try {
    if ((await stat(source)).size > 1e6) throw Error("Input too large");
    const raw = await readFile(source, "utf8");
    if (raw !== previous) {
      const { values } = extractTable(
        raw,
        unit === "rupees" ? 1e-5 : unit === "crore" ? 100 : 1,
      );
      const data = ledgerSchema.parse({
        label,
        opening: Number(opening),
        income: values.map((v) => v[0]),
        cost: values.map((v) => v[1]),
      });
      await writeFile(target, JSON.stringify(data, null, 2), {
        flag: previous ? "w" : "wx",
      });
      previous = raw;
      console.log("Updated", target);
    }
  } catch {
    console.error(
      "Rejected export. Check size, origin, label, opening cash and 12 complete rows. Last valid output retained.",
    );
    if (!mode) process.exitCode = 1;
  }
  if (mode) setTimeout(refresh, 10000);
}
void refresh();
