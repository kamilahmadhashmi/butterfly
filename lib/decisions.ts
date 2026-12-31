import {
  type Plan,
  type Ledger,
  months,
  simulate,
  money,
  delta,
  base,
  schema,
  possible,
} from "./engine";
import { fiscalName, fiscalPeriods } from "./calendar";
const words = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
];
const month = (s: string, l: Ledger) =>
  fiscalPeriods(l).findIndex((x) => x.toLowerCase() === s.slice(0, 3));
export function interpret(text: string, current: Plan, ledger: Ledger) {
  const q = text
    .toLowerCase()
    .replace(
      /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven)\b/g,
      (x) => String(words.indexOf(x)),
    );
  const p = { ...current };
  const hires =
    q.match(
      /\b(?:hire|recruit|add|hiring|hires?|headcount|recruitment)\s+(?:only |to |of )?(\d+(?:\.\d+)?)\b/,
    ) ||
    q.match(
      /\b(\d+(?:\.\d+)?) (?:hires|engineers|developers|people|employees)\b/,
    );
  const hiringDate = q.match(
    /\b(?:hire|hires|recruit\w*|hiring|engineers|team)\b[^,;]{0,25}?\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)\b/,
  );
  const release = q.match(
    /\b(?:launch|release|ship)\w*\b[^,;]{0,16}?\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)\b/,
  );
  const marketing =
    q.match(
      /\b(?:marketing|campaign|ads|advertising)(?: spend| budget)?\s*(?:to |at |of |is |[=:]\s*)?₹?\s*(\d+(?:\.\d+)?)(?:l| lakhs?)?\b/,
    ) ||
    q.match(
      /(?:spend|budget|allocate)\s*₹?\s*(\d+(?:\.\d+)?)(?:l| lakh)?\s+(?:on |for )?(?:ads|marketing|advertising)/,
    );
  const penalty = q.match(
    /(?:penalty|revenue loss)\s*(?:to |of |at )?₹?\s*(\d+(?:\.\d+)?)/,
  );
  const relative = q.match(
    /(?:reduce|cut|increase|raise)\s+(marketing|advertising|hires|hiring)(?: spend| budget)? by ₹?(\d+)/,
  );
  if (
    !hires &&
    !hiringDate &&
    !release &&
    !marketing &&
    !penalty &&
    !relative &&
    !/\b(no hires|no hiring|hire nobody|cancel hiring|stop hiring)\b/.test(q) &&
    !/\b(cash|runway|burn|shortfall|break even|revenue|expenses|costs|survive)\b/.test(
      q,
    )
  )
    return null;
  if (/%|crore|million|₹?\d+,\d+/.test(q))
    throw Error(
      "Use the supported fiscal hiring and launch windows, and amounts in lakhs without percentages.",
    );
  if (hires) p.hires = Number(hires[1]);
  if (
    /\b(no hires|no hiring|hire nobody|freeze hiring|cancel hiring|stop hiring)\b/.test(
      q,
    )
  )
    p.hires = 0;
  if (hiringDate && !/\b(?:launch|release|ship)\w*\b/.test(hiringDate[0]))
    p.start = month(hiringDate[1], ledger);
  if (release) p.launch = month(release[1], ledger);
  if (marketing) p.budget = Number(marketing[1]);
  if (penalty) p.loss = Number(penalty[1]);
  if (relative) {
    const field = relative[1].startsWith("hir") ? "hires" : "budget";
    p[field] +=
      (/^(reduce|cut)/.test(relative[0]) ? -1 : 1) * Number(relative[2]);
  }
  if (!schema.safeParse(p).success)
    throw Error(
      "Check the fiscal hiring and launch windows, 0–11 hires, ₹0–10L marketing and ₹0–18L penalty.",
    );
  if (!possible(p))
    throw Error(
      fiscalName(ledger, 7) +
        " launch requires at least eight hires starting in " +
        fiscalName(ledger, 5) +
        ".",
    );
  const rows = simulate(p, ledger),
    end = rows[11],
    prior = simulate(base, ledger)[11],
    first = rows.find((r) => r.cash <= 0);
  const when =
    q.match(
      /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(?:cash|revenue|burn|balance|expenses)\b/,
    ) ||
    q.match(
      /\b(?:cash|revenue|burn|balance|expenses)\s+(?:in|for|at)\s+([a-z]+)\b/,
    );
  const m = when ? month(when[1], ledger) : -1;
  const selected = rows[m] || end;
  const changes = JSON.stringify(p) !== JSON.stringify(current);
  const answer =
    selected.month +
    " closes at " +
    money(selected.cash) +
    " with " +
    money(selected.income) +
    " revenue, " +
    money(selected.cost) +
    " expenses and " +
    money(selected.burn) +
    " net burn. " +
    fiscalName(ledger, 11) +
    " cash changes by " +
    delta(end.cash - prior.cash) +
    " vs. history. " +
    (first
      ? "First nonpositive balance in " + first.month + "."
      : end.burn > 0
        ? "Runway at " +
          fiscalName(ledger, 11) +
          " burn is " +
          (end.cash / end.burn).toFixed(1) +
          " months."
        : "Cash stays positive and " +
          fiscalName(ledger, 11) +
          " has no net burn.");
  return { p, changes, answer };
}
