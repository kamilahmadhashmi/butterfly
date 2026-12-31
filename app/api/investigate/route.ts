import {
  schema,
  simulate,
  base,
  possible,
  describe,
  ledgerSchema,
  defaultAssumptions,
} from "../../../lib/engine";
import { verifiedOwner } from "../../../lib/owner";
import { policy as labPolicy, run as runLab } from "../../../lib/worlds";
import { z } from "zod";
const topics = {
  tradeoff: "Explain the dominant trade-off relative to the historical path.",
  risk: "Explain the greatest cash-flow risk and which assumption could reverse the result.",
  hiring:
    "Explain how ramp time and payroll shape this outcome. Suggest one alternate hiring test.",
  launch:
    "Compare the impact of marketing spend and release timing. Identify a useful sensitivity test.",
};
const input = z
  .object({
    plan: schema.refine(possible),
    topic: z.enum(["tradeoff", "risk", "hiring", "launch"]),
  })
  .strict();
const chat = z
  .object({
    plan: schema.refine(possible),
    topic: z.literal("conversation"),
    consent: z.literal("fictional-nova-only"),
    question: z.string().trim().min(1).max(1500),
    history: z
      .array(
        z
          .object({
            question: z.string().max(1500),
            answer: z.string().max(4800),
          })
          .strict(),
      )
      .max(3),
  })
  .strict();
const documentChat = chat
  .extend({
    topic: z.literal("document"),
    consent: z.literal("reviewed-nonconfidential-figures"),
    figures: ledgerSchema
      .omit({ label: true, provenance: true, year: true })
      .strict(),
  })
  .strict();
const labChat = documentChat
  .extend({
    topic: z.literal("lab"),
    policy: labPolicy,
  })
  .refine(({ plan, policy }) =>
    Object.entries(plan).every(
      ([key, value]) => policy[key as keyof typeof plan] === value,
    ),
  );
let last = 0;
function issue(message: string, status = 503) {
  return Response.json(
    { message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}
const fail = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  const host = req.headers.get("host") || "";
  const local =
    !process.env.VERCEL &&
    /^(localhost|127\.0\.0\.1):\d+$/.test(host) &&
    req.headers.get("origin") === "http://" + host;
  const production =
    process.env.VERCEL_ENV === "production" &&
    host === "butterfly-nova-studio.vercel.app" &&
    req.headers.get("origin") === "https://" + host;
  if (
    (!production && !local) ||
    process.env.NEXT_PUBLIC_OWNER_AI !== "yes" ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403);
  const google = process.env.AI_PROVIDER === "gemini";
  if (production && (!google || !(await verifiedOwner(req)))) return fail(403);
  const key = process.env.GEMINI_API_KEY;
  if (
    google
      ? !key || process.env.CONFIRMED_FREE_PROJECT !== "yes"
      : process.env.AI_PROVIDER !== "ollama"
  )
    return issue("Free project configuration is incomplete.");
  const bytes = Number(req.headers.get("content-length"));
  if (!Number.isInteger(bytes) || bytes <= 0 || bytes > 90000) return fail(413);
  const parsed = z
    .union([input, chat, documentChat, labChat])
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return issue("Check the plan, reviewed figures and consent.", 400);
  const { plan, topic } = parsed.data;
  if (Date.now() - last < 12000) return fail(429);
  last = Date.now();
  // Rebuild results from the fictional case. Only explicit conversation requests include typed text.
  const scenario = (p: typeof plan) => {
    const rows = simulate(p);
    return {
      policy: describe(p),
      monthlyLossAtZeroHires: p.loss,
      closing: rows[11],
      lowestCash: Math.min(...rows.map((r) => r.cash)),
      firstShortfall: rows.find((r) => r.cash <= 0)?.month || "none",
    };
  };
  const prompt = [
    "Explain a fictional software startup simulation, NOVA, through December only. Values are INR lakh. New hires reach capacity over four months. Reduced hiring saves payroll but may limit revenue from September. Marketing costs money from July and affects demand with a lag. Positive net burn means spending exceeds receipts. Positive closing cash does not establish financial stability or future survival. Ground each sentence in the simulation. Do not give financial advice or promise outcomes.",
    topic === "conversation" || topic === "document" || topic === "lab"
      ? "Discuss the user's question about NOVA."
      : topics[topic],
    "Write two or three short sentences. Use conditional language. End with one assumption to test. Under eighty words, plain text only. No digits, currency symbols, Markdown, guarantees, or claims of stability.",
    JSON.stringify({ historical: scenario(base), alternative: scenario(plan) }),
  ].join("\n");
  const conversation =
    parsed.data.topic === "conversation" ||
    parsed.data.topic === "document" ||
    parsed.data.topic === "lab"
      ? parsed.data
      : null;
  const contents = conversation
    ? [
        ...conversation.history.flatMap((h) => [
          { role: "user", parts: [{ text: h.question }] },
          { role: "model", parts: [{ text: h.answer }] },
        ]),
        { role: "user", parts: [{ text: conversation.question }] },
      ]
    : [{ parts: [{ text: prompt }] }];
  const instructions =
    conversation?.topic === "lab"
      ? (() => {
          const ledger = { label: "Reviewed figures", ...conversation.figures };
          const rows = runLab(ledger, conversation.policy).map((r) => ({
            month: r.month,
            income: r.income,
            cost: r.cost,
            cash: r.cash,
            outstanding: r.outstanding,
            receivable: r.receivable,
          }));
          return (
            "Analyze this hypothetical Lab branch using only the reviewed figures, policy and calculated rows below. Units INR lakh. Distinguish observed figures from assumptions. Do not infer causality, give financial advice or promise outcomes. Cite months and fields used, identify missing information and suggest one sensitivity test. Answer in plain text. " +
            JSON.stringify({
              opening: ledger.opening,
              reported: { income: ledger.income, cost: ledger.cost },
              businessModel: ledger.assumptions ?? defaultAssumptions,
              policy: conversation.policy,
              calculated: rows,
            })
          );
        })()
      : conversation?.topic === "document"
        ? (() => {
            const ledger = { label: "Imported", ...conversation.figures };
            function summary(q: typeof plan) {
              const rows = simulate(q, ledger);
              return {
                months: rows.map(({ month, income, cost, cash }) => ({
                  month,
                  income,
                  cost,
                  cash,
                })),
                totalReceipts: rows.reduce((s, r) => s + r.income, 0),
                totalCosts: rows.reduce((s, r) => s + r.cost, 0),
                lowestCash: Math.min(...rows.map((r) => r.cash)),
              };
            }
            return (
              "Analyze only these reviewed monthly ledger figures in INR lakh. You cannot see the original document. Use the ledger by default. The selected simulation applies hypothetical startup hiring, campaign and launch assumptions. Distinguish its results from reported figures. Answer briefly in plain text. Never infer company identity, give financial advice or invent missing facts. Show arithmetic when asked. " +
              JSON.stringify({
                opening: ledger.opening,
                ledger: summary(base),
                selected: summary(plan),
                assumptions: describe(plan),
                businessModel: ledger.assumptions ?? defaultAssumptions,
              })
            );
          })()
        : conversation
          ? "You are Butterfly's analyst for fictional NOVA. Answer the question in context, using only the data below for numerical claims. Units INR lakh. Distinguish assumptions and simulated results. Positive burn means costs exceed receipts. Do not claim causality or guarantee survival. Explain unknowns. Give a concise plain text answer. " +
            JSON.stringify({
              historical: simulate(base),
              selected: simulate(plan),
              plan,
            })
          : "";
  try {
    const r = await fetch(
      google
        ? "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent"
        : "http://127.0.0.1:11434/api/generate",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(google ? { "x-goog-api-key": key! } : {}),
        },
        body: JSON.stringify(
          google
            ? {
                contents,
                ...(conversation
                  ? { systemInstruction: { parts: [{ text: instructions }] } }
                  : {}),
                generationConfig: {
                  maxOutputTokens: conversation ? 1400 : 650,
                },
              }
            : {
                model: "qwen2.5:1.5b",
                prompt: conversation
                  ? instructions + JSON.stringify(contents)
                  : prompt,
                stream: false,
                options: { num_predict: 180 },
              },
        ),
        signal: AbortSignal.timeout(22000),
        cache: "no-store",
        redirect: "error",
      },
    );
    if (!r.ok) {
      const reason = String(
        (await r.json().catch(() => null))?.error?.message || "",
      );
      const cause = /leaked/i.test(reason)
        ? "Key flagged by Google"
        : /expired/i.test(reason)
          ? "Key expired"
          : /API key not valid/i.test(reason)
            ? "Invalid key"
            : /location|region/i.test(reason)
              ? "Unsupported region"
              : /billing/i.test(reason)
                ? "Free access unavailable"
                : /blocked|restrict/i.test(reason)
                  ? "Key restriction"
                  : /suspended|disabled/i.test(reason)
                    ? "Service disabled"
                    : /permission/i.test(reason)
                      ? "Permission denied"
                      : r.status === 404
                        ? "Model not found"
                        : "Provider error";
      return issue(
        cause + " (Gemini HTTP " + r.status + ").",
        r.status === 429 ? 429 : 503,
      );
    }
    const j = await r.json();
    if (google && !j.candidates?.[0]?.content?.parts)
      return issue("Gemini returned no usable text.");
    const reply = google
      ? j.candidates[0].content.parts
          .filter((p: { thought?: boolean }) => !p.thought)
          .map((p: { text: string }) => p.text)
          .join(" ")
      : j.response;
    const explanation = conversation
      ? z.string().trim().min(1).max(4800).parse(reply)
      : z
          .string()
          .trim()
          .min(8)
          .max(900)
          .regex(/^[^0-9<>]+$/)
          .refine(
            (s) =>
              !/\b(guarantee\w*|ensure\w*|risk.free|financial stability|certainly|definitely)\b/i.test(
                s,
              ),
          )
          .parse(reply);
    return Response.json(
      { provider: google ? "Gemini 3.1 Flash-Lite" : "Ollama", explanation },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return issue(
      e instanceof z.ZodError
        ? "Gemini draft failed the quality check. Retry with another focus."
        : e instanceof Error && e.name === "TimeoutError"
          ? "Gemini timed out."
          : "Could not reach Gemini.",
    );
  }
}
