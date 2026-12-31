import { useEffect, useRef, useState } from "react";
import { money, delta } from "../lib/engine";
type Model = { prompt: (q: string) => Promise<string>; destroy: () => void };
type Local = {
  availability: () => Promise<string>;
  create: () => Promise<Model>;
};
export default function LocalChat({
  facts,
  summary,
  opening,
  closing,
  closingMonth = "December",
}: {
  facts: string;
  summary: string;
  opening: number;
  closing: number;
  closingMonth?: string;
}) {
  const [turns, set] = useState<string[]>([]),
    [q, ask] = useState(""),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  const model = useRef<Model | null>(null),
    generation = useRef(0);
  const worker = useRef<Worker | null>(null);
  const [draft, stream] = useState("");
  function calculated() {
    if (
      !/\b(cash|balance|balances)\b/i.test(q) ||
      !/\b(opening|initial|started|start|beginning)\b/i.test(q) ||
      !/\b(closing|december|dec|end|ending|final)\b/i.test(q)
    )
      return false;
    const difference = closing - opening;
    const answer =
      "Calculated · Opening cash " +
      money(opening) +
      " · " + closingMonth + " cash " +
      money(closing) +
      ". " +
      (Math.abs(difference) < 0.0000001
        ? "The balances are equal."
        : difference > 0
          ? closingMonth + " cash is higher."
          : "Opening cash is higher.") +
      " Change " +
      delta(difference) +
      ".";
    set((t) => [...t.slice(-8), q, answer]);
    ask("");
    say("");
    return true;
  }
  function generate() {
    if (!q.trim() || busy) return;
    if (calculated()) return;
    const id = generation.current;
    wait(true);
    stream("");
    say("Loading SmolLM2 locally…");
    const w = worker.current ?? new Worker("/chat.js", { type: "module" });
    worker.current = w;
    const failed = () => {
      if (id !== generation.current) return;
      w.terminate();
      worker.current = null;
      wait(false);
      stream("");
      say(
        "Local generation failed. Check your connection and available memory, or use MiniLM below.",
      );
    };
    w.onerror = failed;
    w.onmessage = ({ data }) => {
      if (id !== generation.current) return;
      if (data.error) return failed();
      if (Number.isFinite(data.progress))
        say("Downloading weights · " + data.progress + "%");
      if (data.ready) say("Generating on this device…");
      if (data.chunk) stream((v) => (v.length > 15 ? "·" : v + "·"));
      if (data.rejected) {
        wait(false);
        stream("");
        say(
          "Draft withheld because it repeated, contained figures or ended mid-sentence. Check the calculated summary or rephrase your question.",
        );
        return;
      }
      if (data.answer) {
        set((t) => [...t.slice(-8), q, data.answer]);
        ask("");
        stream("");
        wait(false);
        say("");
      }
    };
    w.postMessage({ facts, summary, question: q, turns });
  }
  function reset() {
    generation.current++;
    worker.current?.terminate();
    worker.current = null;
    model.current?.destroy();
    model.current = null;
  }
  useEffect(() => {
    ask("");
    stream("");
    set([]);
    say("");
    wait(false);
    return reset;
  }, [facts]);
  async function send() {
    if (calculated()) return;
    const id = generation.current;
    wait(true);
    try {
      const api = (window as unknown as { LanguageModel?: Local })
        .LanguageModel;
      if (!api || (await api.availability()) !== "available") {
        say(
          "No installed browser language model detected. Choose Load & ask SmolLM2 or use the calculation questions below.",
        );
        return;
      }
      const session = model.current ?? (await api.create());
      if (id !== generation.current) {
        session.destroy();
        return;
      }
      model.current = session;
      const answer = await session.prompt(
        "Act as a concise decision analyst. Discuss only the simulation below. Amounts are INR lakh. Cite the supplied figures, identify assumptions, and say when evidence is missing. No financial advice.\n" +
          facts +
          "\nQuestion: " +
          q,
      );
      if (id === generation.current) {
        set((t) => [...t.slice(-8), q, answer]);
        ask("");
        say("");
      }
    } catch {
      if (id === generation.current)
        say("Local model unavailable. Try the calculated answers below.");
    } finally {
      if (id === generation.current) wait(false);
    }
  }
  return (
    <details>
      <summary>Open-ended conversation · on device</summary>
      <p>
        <b>Calculated summary</b> · {summary}
      </p>
      <p>
        Use an installed browser model or download SmolLM2 from Hugging Face
        with the button below. The first download is several hundred MB and may
        use mobile data. SmolLM2 uses the calculated summary and can take
        several minutes. Both options use this branch’s numbers and questions on
        this device. Edits reset the conversation. Verify generated claims
        against the dossier.
      </p>
      {turns.map((t, i) => (
        <p key={i}>
          <b>
            {i % 2
              ? t.startsWith("Calculated ·")
                ? "Simulator"
                : "Local AI · unverified draft"
              : "You"}{" "}
            ·{" "}
          </b>
          {t}
        </p>
      ))}
      <textarea
        aria-label="Ask on device"
        value={q}
        disabled={busy}
        maxLength={800}
        onChange={(e) => ask(e.target.value)}
      />
      <button disabled={busy || !q.trim()} onClick={send}>
        Ask on device
      </button>
      <button disabled={busy || !q.trim()} onClick={generate}>
        Load & ask SmolLM2
      </button>
      {draft && <p style={{ whiteSpace: "pre-wrap" }}>{draft}</p>}
      <button
        onClick={() => {
          reset();
          set([]);
          ask("");
          wait(false);
          say("");
        }}
      >
        Clear conversation
      </button>
      <p role="status">{msg}</p>
    </details>
  );
}
