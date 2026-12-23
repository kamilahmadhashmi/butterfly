import { useState, useMemo } from "react";
import { extractTable } from "../lib/tables";
import { Ledger, ledgerSchema, money, base } from "../lib/engine";
import NovaChat from "./NovaChat";
import { Unzip, UnzipInflate } from "fflate";
function inspectZip(data: Uint8Array) {
  let size = 0,
    files = 0;
  const zip = new Unzip((file) => {
    if (++files > 300 || /\.bin$|\.zip$|externalLinks|\.\.\//i.test(file.name))
      throw Error("Unsupported workbook");
    file.ondata = (err, chunk) => {
      if (err || (size += chunk.length) > 12e6)
        throw Error("Workbook expands past the 12 MB limit");
    };
    file.start();
  });
  zip.register(UnzipInflate);
  zip.push(data, true);
}
async function ocr(image: HTMLCanvasElement | File) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    langPath: location.origin + "/ocr",
    gzip: false,
    corePath: "/ocr/tesseract-core-lstm.wasm.js",
  });
  try {
    return (await worker.recognize(image)).data.text;
  } finally {
    await worker.terminate();
  }
}
export async function read(file: File, sheetNumber = 1, forceOCR = false) {
  if (file.size > 10 * 1024 * 1024) throw Error("Limit 10 MiB per file");
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "xlsx") {
    inspectZip(new Uint8Array(await file.arrayBuffer()));
    const { readSheet } = await import("read-excel-file/browser");
    const sheet = await readSheet(file, sheetNumber);
    if (sheet.length > 1000)
      throw Error("Select a sheet with up to 1,000 rows.");
    return sheet
      .map((r) =>
        r
          .map((v) =>
            v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ""),
          )
          .join("\t"),
      )
      .join("\n");
  }
  if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const task = pdf.getDocument({
      data: await file.arrayBuffer(),
      maxImageSize: 4000000,
    });
    const doc = await task.promise;
    let text = "";
    try {
      if (doc.numPages > 20) throw Error("Split PDF into 20 pages or fewer");
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const bands = new Map<
          number,
          { x: number; end: number; s: string }[]
        >();
        for (const item of content.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const [, , , , x, y] = item.transform;
          const key = Math.round(y / 3) * 3;
          const cells = bands.get(key) || [];
          cells.push({ x, end: x + item.width, s: item.str.trim() });
          bands.set(key, cells);
        }
        let str = [...bands.entries()]
          .sort((a, b) => b[0] - a[0])
          .map(([, row]) => {
            row.sort((a, b) => a.x - b.x);
            return row
              .map(
                (cell, i) =>
                  (!i
                    ? ""
                    : cell.x - row[i - 1].end > 8
                      ? "\t"
                      : cell.x - row[i - 1].end > 1
                        ? " "
                        : "") + cell.s,
              )
              .join("");
          })
          .join("\n");
        if (forceOCR || !str.trim()) {
          const c = document.createElement("canvas"),
            v = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(2, Math.sqrt(4e6 / (v.width * v.height))),
          });
          c.width = viewport.width;
          c.height = viewport.height;
          await page.render({
            canvas: c,
            canvasContext: c.getContext("2d")!,
            viewport,
          }).promise;
          str = await ocr(c);
        }
        text += str + "\n";
      }
      return text;
    } finally {
      await task.destroy();
    }
  }
  if (["png", "jpg", "jpeg"].includes(ext || "")) {
    const image = await createImageBitmap(file);
    const pixels = image.width * image.height;
    image.close();
    if (pixels > 4e6) throw Error("Reduce image to 4 megapixels or fewer");
    return ocr(file);
  }
  if (ext !== "csv" && ext !== "txt") throw Error("Select a supported file");
  return file.text();
}
export default function Importer({
  apply,
  restore,
}: {
  apply: (x: Ledger) => void;
  restore: (x: any) => void;
}) {
  const [text, set] = useState(""),
    [label, name] = useState("My company"),
    [opening, cash] = useState(""),
    [msg, status] = useState(""),
    [busy, wait] = useState(false);
  const [unit, units] = useState(1);
  const [source, store] = useState<File>();
  const [sheet, pick] = useState("1");
  const parsed = useMemo(() => {
    try {
      return { table: extractTable(text, unit) };
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [text, unit]);
  const preview =
    parsed.table &&
    ledgerSchema.safeParse({
      label: "Reviewed",
      opening: Number(opening),
      income: parsed.table.values.map((r) => r[0]),
      cost: parsed.table.values.map((r) => r[1]),
    });
  async function load(file?: File, index = 1, force = false) {
    if (!file) return;
    if (file !== source) {
      cash("");
      pick("1");
      store(file);
    }
    set("");
    wait(true);
    status("Reading locally…");
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        if (file.size > 262144) throw Error("Backup too large");
        const w = JSON.parse(await file.text());
        if (confirm("Replace current workspace from backup?")) restore(w);
        status("");
      } else {
        const raw = await read(file, index, force);
        if (raw.length > 30000)
          throw Error("Select a table under 30,000 characters.");
        set(raw);
        units(1);
        status("Review detected amounts and choose the source unit below.");
        name(file.name.split(".")[0].slice(0, 60));
      }
    } catch (e) {
      status(
        "Cannot read file. " +
          (e instanceof Error ? e.message.slice(0, 100) : "Try CSV."),
      );
    } finally {
      wait(false);
    }
  }
  async function submit() {
    try {
      if (!label.trim()) throw Error("Supply a case name.");
      if (!parsed.table) throw Error(parsed.error);
      const entries = parsed.table.values;
      const v = ledgerSchema.safeParse({
        label,
        opening: +opening,
        income: entries.map((x) => x[0]),
        cost: entries.map((x) => x[1]),
      });
      if (!v.success)
        throw Error("Check opening balance and amounts (maximum ₹1,000,000L).");
      if (
        confirm(
          "Replace the current case and saved branches with your reviewed figures?",
        )
      )
        apply(v.data);
    } catch (e) {
      status((e as Error).message);
    }
  }
  return (
    <>
      <p>
        Files are processed on this device. Import a CSV, TXT, XLSX sheet, PDF,
        English scan, or a Butterfly JSON backup. Use trusted files only.
      </p>
      <input
        type="file"
        aria-label="Source document"
        disabled={busy}
        accept=".csv,.txt,.xlsx,.pdf,.png,.jpg,.jpeg,.json"
        onChange={(e) => {
          void load(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {source && /\.xlsx$/i.test(source.name) && (
        <>
          <label>
            Worksheet number
            <input
              type="number"
              min={1}
              max={300}
              value={sheet}
              disabled={busy}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
          <button
            disabled={
              busy || !Number.isInteger(+sheet) || +sheet < 1 || +sheet > 300
            }
            onClick={() => {
              cash("");
              void load(source, +sheet);
            }}
          >
            Read worksheet
          </button>
        </>
      )}
      {source && /\.pdf$/i.test(source.name) && (
        <button disabled={busy} onClick={() => load(source, 1, true)}>
          Retry PDF with OCR on every page
        </button>
      )}
      <label>
        Company
        <input
          value={label}
          maxLength={60}
          onChange={(e) => name(e.target.value)}
        />
      </label>
      <label>
        Opening cash (₹ lakh)
        <input
          value={opening}
          type="number"
          onChange={(e) => cash(e.target.value)}
        />
      </label>
      <label>
        Source table · January–December
        <textarea
          maxLength={30000}
          value={text}
          placeholder={"Jan,8,20\nFeb,9,23\n…"}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        Source amounts
        <select value={unit} onChange={(e) => units(+e.target.value)}>
          <option value={1}>₹ lakh</option>
          <option value={0.00001}>₹ rupees</option>
          <option value={0.01}>₹ thousands</option>
          <option value={100}>₹ crore</option>
        </select>
      </label>
      {text &&
        (parsed.table ? (
          <div className="ledger-preview">
            <strong>
              12 months detected ·{" "}
              {parsed.table.wide ? "Months across columns" : "Months down rows"}
            </strong>
            <p>
              {money(parsed.table.totals[0])} revenue ·{" "}
              {money(parsed.table.totals[1])} expenses
            </p>
            {parsed.table.year && (
              <p>
                Source year {parsed.table.year} · Mapped to the simulator’s 2026
                calendar.
              </p>
            )}
            <details>
              <summary>Review extracted amounts in ₹ lakh</summary>
              <pre>{parsed.table.csv}</pre>
            </details>
          </div>
        ) : (
          <p role="alert">{parsed.error}</p>
        ))}
      <p>
        Apply NOVA’s hiring, campaign and launch assumptions to this ledger. OCR
        and spreadsheet values require manual review.
      </p>
      <p role="status" className="message">
        {msg}
      </p>
      {parsed.table && !preview?.success && (
        <p>
          Enter opening cash in lakh to continue. It must be positive. Check
          that all amounts are within ₹1,000,000 lakh.
        </p>
      )}
      {!busy &&
        preview?.success &&
        process.env.NEXT_PUBLIC_OWNER_AI === "yes" && (
          <section className="ai-card">
            <NovaChat
              key={JSON.stringify([text, opening, unit])}
              ledger={preview.data}
              plan={base}
            />
          </section>
        )}
      <button
        className="primary full"
        disabled={busy || !preview?.success}
        onClick={submit}
      >
        Use reviewed ledger
      </button>
    </>
  );
}
