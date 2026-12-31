import { useState, useMemo, useRef, useEffect } from "react";
import { extractTable } from "../lib/tables";
import {
  Ledger,
  ledgerSchema,
  money,
  base,
  defaultAssumptions,
  months,
} from "../lib/engine";
import BusinessModel from "./BusinessAssumptions";
import NovaChat from "./NovaChat";
import { Unzip, UnzipInflate } from "fflate";
import { fiscalMonth } from "../lib/calendar";
import { selectedPages } from "../lib/document-pages";
import { selectTableLines, suggestTableSections, type TableSection } from "../lib/table-sections";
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
async function ocr(image: HTMLCanvasElement | File, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    langPath: location.origin + "/ocr",
    gzip: false,
    corePath: "/ocr/tesseract-core-lstm.wasm.js",
  });
  let abort: (() => void) | undefined;
  try {
    signal?.throwIfAborted();
    const cancelled = new Promise<never>((_, reject) => {
      abort = () => reject(new DOMException("Reading cancelled", "AbortError"));
      signal?.addEventListener("abort", abort, { once: true });
    });
    return (await Promise.race([worker.recognize(image), cancelled])).data.text;
  } finally {
    if (abort) signal?.removeEventListener("abort", abort);
    await worker.terminate();
  }
}
function enhance(
  image: CanvasImageSource,
  width: number,
  height: number,
  degrees: number,
) {
  const angle = (degrees * Math.PI) / 180,
    sin = Math.abs(Math.sin(angle)),
    cos = Math.abs(Math.cos(angle));
  const w = width * cos + height * sin,
    h = width * sin + height * cos;
  const scale = Math.min(1, Math.sqrt(4e6 / (w * h)));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(w * scale));
  canvas.height = Math.max(1, Math.floor(h * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(angle);
  ctx.filter = "grayscale(1) contrast(1.6)";
  ctx.drawImage(
    image,
    (-width * scale) / 2,
    (-height * scale) / 2,
    width * scale,
    height * scale,
  );
  return canvas;
}
export async function read(
  file: File,
  sheetNumber = 1,
  forceOCR = false,
  annotate = false,
  options: { pages?: string; rotation?: number; enhance?: boolean; signal?: AbortSignal } = {},
) {
  options.signal?.throwIfAborted();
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
    const abort = () => { void task.destroy().catch(() => {}); };
    options.signal?.addEventListener("abort", abort, { once: true });
    let text = "";
    try {
      const doc = await task.promise;
      for (const i of selectedPages(doc.numPages, options.pages)) {
        options.signal?.throwIfAborted();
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
          str = await ocr(
            options.enhance
              ? enhance(c, c.width, c.height, options.rotation ?? 0)
              : c,
            options.signal,
          );
        }
        text += (annotate ? "[[Page " + i + "]]\n" : "") + str + "\n";
      }
      return text;
    } finally {
      options.signal?.removeEventListener("abort", abort);
      await task.destroy();
    }
  }
  if (["png", "jpg", "jpeg"].includes(ext || "")) {
    const image = await createImageBitmap(file);
    try {
      if (image.width * image.height > 40e6)
        throw Error("Reduce image to 40 megapixels or fewer");
      if (options.enhance || image.width * image.height > 4e6)
        return await ocr(
          enhance(image, image.width, image.height, options.rotation ?? 0), options.signal,
        );
      return await ocr(file, options.signal);
    } finally {
      image.close();
    }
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
    [year, setYear] = useState<string>(),
    [msg, status] = useState(""),
    [busy, wait] = useState(false);
  const reading = useRef<AbortController | null>(null);
  useEffect(() => () => reading.current?.abort(), []);
  const [unit, units] = useState(1);
  const [fiscalStart, setFiscalStart] = useState(1);
  const [pages, setPages] = useState("");
  const [rotation, setRotation] = useState(0);
  const [original, setOriginal] = useState<string>();
  const [lineStart, setLineStart] = useState("1");
  const [lineEnd, setLineEnd] = useState("1");
  const [lineHeader, setLineHeader] = useState("");
  const sections = useMemo(() => original ? suggestTableSections(original) : [], [original]);
  const numberedSource = useMemo(() => original?.split(/\r?\n/)
    .map((line, i) => String(i + 1).padStart(4, " ") + "  " + line).join("\n"), [original]);
  const periods = months.map((_, i) => fiscalMonth(2026, fiscalStart, i).label);
  const [model, setModel] = useState(defaultAssumptions);
  const [modelReviewed, reviewModel] = useState(false);
  const [source, store] = useState<File>();
  const [sheet, pick] = useState("1");
  const [origin, setOrigin] =
    useState<Omit<NonNullable<Ledger["provenance"]>, "months">>();
  const [edits, setEdits] = useState<{
    source: string;
    values: Record<string, string>;
  }>({ source: "", values: {} });
  const sourceKey = JSON.stringify([text, unit, fiscalStart]);
  const changes = edits.source === sourceKey ? edits.values : {};
  const parsed = useMemo(() => {
    try {
      return { table: extractTable(text, unit, fiscalStart) };
    } catch (error) {
      return { error: (error as Error).message };
    }
  }, [text, unit, fiscalStart]);
  const values = parsed.table?.values.map((row, i) =>
    row.map((v, j) => {
      const edited = changes[`${i}:${j}`];
      return edited === undefined
        ? v
        : edited.trim() === ""
          ? NaN
          : Number(edited);
    }),
  );
  const provenance: Ledger["provenance"] = parsed.table
    ? {
        ...(origin ?? {
          kind: "text" as const,
          name: "Pasted or edited table",
        }),
        months: parsed.table.references.map((ref, i) => {
          const cell = (c: typeof ref.income, j: number) => ({
            line: c.line,
            column: c.column,
            ...(origin?.kind === "pdf" && c.page ? { page: c.page } : {}),
            ...(changes[`${i}:${j}`] !== undefined ? { edited: true } : {}),
          });
          return { income: cell(ref.income, 0), cost: cell(ref.cost, 1) };
        }),
      }
    : undefined;
  const preview =
    parsed.table &&
    ledgerSchema.safeParse({
      label: "Reviewed",
      opening: Number(opening),
      income: values!.map((r) => r[0]),
      cost: values!.map((r) => r[1]),
      year: Number(year ?? parsed.table.year ?? 2026),
      ...(fiscalStart !== 1 ? { fiscalStart } : {}),
      ...(modelReviewed ? { assumptions: model } : {}),
    });
  async function load(file?: File, index = 1, force = false) {
    if (!file) return;
    setOriginal(undefined);
    setEdits({ source: "", values: {} });
    if (file !== source) {
      cash("");
      setYear(undefined);
      setPages("");
      setRotation(0);
      pick("1");
      store(file);
    }
    set("");
    wait(true);
    const controller = new AbortController();
    reading.current = controller;
    status("Reading locally…");
    try {
      if (file.name.toLowerCase().endsWith(".json")) {
        if (file.size > 262144) throw Error("Backup too large");
        const w = JSON.parse(await file.text());
        if (confirm("Replace current workspace from backup?")) restore(w);
        status("");
      } else {
        const raw = await read(file, index, force, true, {
          pages: file === source ? pages : "",
          rotation: file === source ? rotation : 0,
          enhance: force,
          signal: controller.signal,
        });
        if (raw.length > 150000)
          throw Error("Select fewer PDF pages or a source under 150,000 characters.");
        set(raw);
        setOriginal(raw);
        setLineStart("1");
        setLineEnd(String(raw.split(/\r?\n/).length));
        setLineHeader("");
        const ext = file.name.split(".").pop()?.toLowerCase();
        const kind =
          ext === "xlsx" || ext === "pdf" || ext === "csv"
            ? ext
            : ["png", "jpg", "jpeg"].includes(ext || "")
              ? "image"
              : "text";
        setOrigin({
          kind,
          name: file.name.slice(0, 120) || "Source",
          ...(kind === "xlsx" ? { sheet: index } : {}),
        });
        units(1);
        status("Review detected amounts and choose the source unit below.");
        name(file.name.split(".")[0].slice(0, 60));
      }
    } catch (e) {
      if (controller.signal.aborted) {
        status("Reading cancelled. Select a file or retry when ready.");
        setOrigin(undefined);
        return;
      }
      status(
        "Cannot read file. " +
          (e instanceof Error ? e.message.slice(0, 100) : "Try CSV."),
      );
      setOrigin(undefined);
    } finally {
      if (reading.current === controller) reading.current = null;
      wait(false);
    }
  }
  function chooseSection(section?: TableSection) {
    if (original === undefined) return;
    try {
      const chosen = section ?? {
        start: +lineStart, end: +lineEnd,
        ...(lineHeader ? { header: +lineHeader } : {}),
      };
      set(selectTableLines(original, chosen));
      setEdits({ source: "", values: {} });
      setLineStart(String(chosen.start));
      setLineEnd(String(chosen.end));
      setLineHeader(chosen.header ? String(chosen.header) : "");
      status("Selected source lines. Check the extracted amounts and source unit.");
    } catch (e) { status((e as Error).message); }
  }
  async function submit() {
    try {
      if (!label.trim()) throw Error("Supply a case name.");
      if (!parsed.table) throw Error(parsed.error);
      const entries = values!;
      const v = ledgerSchema.safeParse({
        label,
        opening: +opening,
        income: entries.map((x) => x[0]),
        cost: entries.map((x) => x[1]),
        year: Number(year ?? parsed.table.year ?? 2026),
        ...(fiscalStart !== 1 ? { fiscalStart } : {}),
        ...(modelReviewed ? { assumptions: model } : {}),
        ...(provenance ? { provenance } : {}),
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
      {busy && <button onClick={() => reading.current?.abort()}>Cancel document reading</button>}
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
        <label>
          PDF pages{" "}
          <input
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            placeholder="All, or 52-54"
          />
        </label>
      )}
      {source && /\.(pdf|png|jpe?g)$/i.test(source.name) && (
        <>
          <label>
            Scan rotation in degrees{" "}
            <input
              type="number"
              min={-180}
              max={180}
              value={rotation}
              onChange={(e) =>
                setRotation(Math.max(-180, Math.min(180, +e.target.value)))
              }
            />
          </label>
          <button disabled={busy} onClick={() => load(source, 1, true)}>
            Retry with enhanced OCR
          </button>
        </>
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
        {fiscalStart === 1 ? "Calendar year" : "Fiscal start year"}
        <input
          type="number"
          min={1900}
          max={2099}
          value={year ?? parsed.table?.year ?? "2026"}
          onChange={(e) => setYear(e.target.value)}
        />
      </label>
      <label>
        Fiscal year starts in
        <select
          value={fiscalStart}
          onChange={(e) => {
            setFiscalStart(+e.target.value);
            setEdits({ source: "", values: {} });
            setYear(undefined);
          }}
        >
          {months.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
      </label>
      {original && <details>
        <summary>Select a table from the source</summary>
        <p>For reports with several tables, select one twelve-month table.
          Source line and page references are retained.</p>
        <details>
          <summary>View numbered source lines</summary>
          <pre tabIndex={0} aria-label="Numbered source lines"
            style={{ maxHeight: 280, overflow: "auto", whiteSpace: "pre" }}>{numberedSource}</pre>
        </details>
        {sections.map((section, i) => <button key={i} onClick={() => chooseSection(section)}>
          Use suggested table {i + 1} · lines {section.start}–{section.end}
        </button>)}
        <label>First source line <input type="number" min={1} value={lineStart}
          onChange={e => setLineStart(e.target.value)} /></label>
        <label>Last source line <input type="number" min={1} value={lineEnd}
          onChange={e => setLineEnd(e.target.value)} /></label>
        <label>Header line, if separate <input type="number" min={1} value={lineHeader}
          onChange={e => setLineHeader(e.target.value)} /></label>
        <button onClick={() => chooseSection()}>Use source lines</button>
        <button onClick={() => {
          set(original);
          setEdits({ source: "", values: {} });
          status("Full source restored.");
        }}>Restore full source</button>
      </details>}
      <label>
        {fiscalStart === 1
          ? "Source table · January–December"
          : "Source table · " + periods[0] + "–" + periods[11]}
        <textarea
          maxLength={150000}
          value={text}
          placeholder={"Jan,8,20\nFeb,9,23\n…"}
          onChange={(e) => {
            set(e.target.value);
            setOriginal(undefined);
            setOrigin(undefined);
            setEdits({ source: "", values: {} });
          }}
        />
      </label>
      <label>
        Source amounts
        <select
          value={unit}
          onChange={(e) => {
            units(+e.target.value);
            setEdits({ source: "", values: {} });
          }}
        >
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
              Extracted · {money(parsed.table.totals[0])} revenue ·{" "}
              {money(parsed.table.totals[1])} expenses
            </p>
            {parsed.table.year && (
              <p>
                Source year {parsed.table.year} · Check the calendar year above.
              </p>
            )}
            <details>
              <summary>Review extracted amounts in ₹ lakh</summary>
              <p>
                Correct any extracted values below. Changes are saved as
                reviewed edits in ₹ lakh.
              </p>
              <div className="table">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Receipts</th>
                      <th>Costs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {values!.map((row, i) => (
                      <tr key={i}>
                        <th>{periods[i]}</th>
                        {row.map((v, j) => (
                          <td key={j}>
                            <input
                              aria-label={`${periods[i]} ${j ? "costs" : "receipts"}`}
                              type="number"
                              min={0}
                              max={1000000}
                              step="any"
                              value={changes[`${i}:${j}`] ?? String(v)}
                              onChange={(e) =>
                                setEdits({
                                  source: sourceKey,
                                  values: {
                                    ...changes,
                                    [`${i}:${j}`]: e.target.value,
                                  },
                                })
                              }
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {provenance && (
                <p>
                  Source · {provenance.name}
                  {provenance.sheet ? " · Sheet " + provenance.sheet : ""}.
                  Locations refer to extracted text and columns.
                </p>
              )}
              {provenance?.months.map((ref, i) => (
                <div key={i}>
                  {periods[i]} · Receipts{" "}
                  {ref.income.page ? "page " + ref.income.page + ", " : ""}line{" "}
                  {ref.income.line}, column {ref.income.column}
                  {ref.income.edited ? " (edited)" : ""} · Costs{" "}
                  {ref.cost.page ? "page " + ref.cost.page + ", " : ""}line{" "}
                  {ref.cost.line}, column {ref.cost.column}
                  {ref.cost.edited ? " (edited)" : ""}
                </div>
              ))}
            </details>
          </div>
        ) : (
          <p role="alert">{parsed.error}</p>
        ))}
      <p>
        Review the decision assumptions for this ledger. The defaults come from
        NOVA. OCR and spreadsheet values require manual review.
      </p>
      <details>
        <summary>
          Review business model settings{" "}
          {modelReviewed ? "· applied" : "· defaults"}
        </summary>
        <BusinessModel
          value={model}
          apply={(v) => {
            setModel(v);
            reviewModel(true);
            status("Model settings applied to this import.");
          }}
        />
      </details>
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
              key={JSON.stringify([text, opening, unit, modelReviewed, model])}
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
