import { cancel, possible, simulate, search, trials } from "../lib/engine";
function measure(name: string, fn: () => unknown) {
  for (let i = 0; i < 4; i++) fn();
  const samples = Array.from({ length: 40 }, () => {
    const start = performance.now();
    fn();
    return performance.now() - start;
  }).sort((a, b) => a - b);
  console.log(
    name,
    "median",
    samples[19].toFixed(2),
    "ms · p95",
    samples[37].toFixed(2),
    "ms",
  );
}
measure("One scenario", () => simulate(cancel));
measure("Sensitivity grid", () => {
  for (let hires = 0; hires <= 11; hires++)
    for (let budget = 0; budget <= 10; budget++) {
      const plan = { ...cancel, hires, budget };
      if (possible(plan)) simulate(plan);
    }
});
measure("Reverse search", () => search(3, 30, 20, 15));
measure("Paired trials", () => trials(cancel));
