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
const month = (s: string) =>
  months.findIndex((x) => x.toLowerCase() === s.slice(0, 3));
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
    /\b(?:hire|hires|recruit\w*|hiring|engineers|team)\b[^,;]{0,25}?\b(jun\w*|jul\w*|aug\w*|sep\w*)\b/,
  );
  const release = q.match(
    /\b(?:launch|release|ship)\w*\b[^,;]{0,16}?\b(aug\w*|sep\w*|oct\w*)\b/,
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
  if (
    /%|crore|million|₹?\d+,\d+/.test(q) ||
    ((hires || hiringDate || release) &&
      /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|nov(?:ember)?|dec(?:ember)?)\b(?!\s+(cash|revenue|burn|balance))/.test(
        q,
      ))
  )
    throw Error(
      "Use hires from June to September, launch from August to October, and amounts in lakhs without percentages.",
    );
  if (hires) p.hires = Number(hires[1]);
  if (
    /\b(no hires|no hiring|hire nobody|freeze hiring|cancel hiring|stop hiring)\b/.test(
      q,
    )
  )
    p.hires = 0;
  if (hiringDate && !/\b(?:launch|release|ship)\w*\b/.test(hiringDate[0]))
    p.start = month(hiringDate[1]);
  if (release) p.launch = month(release[1]);
  if (marketing) p.budget = Number(marketing[1]);
  if (penalty) p.loss = Number(penalty[1]);
  if (relative) {
    const field = relative[1].startsWith("hir") ? "hires" : "budget";
    p[field] +=
      (/^(reduce|cut)/.test(relative[0]) ? -1 : 1) * Number(relative[2]);
  }
  if (!schema.safeParse(p).success)
    throw Error(
      "Choose 0–11 hires, ₹0–10L in whole lakhs for marketing and ₹0–18L for the penalty.",
    );
  if (!possible(p))
    throw Error(
      "An August launch requires at least eight hires starting in June.",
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
  const m = when ? month(when[1]) : -1;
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
    " net burn. December cash changes by " +
    delta(end.cash - prior.cash) +
    " vs. history. " +
    (first
      ? "First nonpositive balance in " + first.month + "."
      : end.burn > 0
        ? "Runway at December burn is " +
          (end.cash / end.burn).toFixed(1) +
          " months."
        : "Cash stays positive and December has no net burn.");
  return { p, changes, answer };
}
