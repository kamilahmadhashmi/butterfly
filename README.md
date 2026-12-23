<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero/hero-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero/hero-light.svg">
    <img alt="Butterfly — local-first counterfactual financial decision lab showing NOVA cash trajectories diverging from June" src="docs/assets/hero/hero-dark.svg" width="100%">
  </picture>
</p>

<p align="center">
  <strong>Butterfly</strong> is a local-first counterfactual decision simulator for 12-month startup ledgers.<br>
  Rewind to a hiring fork, vary headcount, marketing spend, and launch timing, and inspect the exact cash impact in ₹ lakh.
</p>

<p align="center">
  <a href="https://butterfly-nova-studio.vercel.app"><strong>Live demo</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/CONFIGURATION.md">Configuration</a> ·
  <a href="docs/DOCUMENTATION-AUDIT.md">Audit report</a>
</p>

<p align="center">
  <img alt="Node 22.x" src="https://img.shields.io/badge/node-22.x-1b162d?style=flat-square&labelColor=0d0b14">
  <img alt="Next.js 16" src="https://img.shields.io/badge/next.js-16-1b162d?style=flat-square&labelColor=0d0b14">
  <img alt="React 19" src="https://img.shields.io/badge/react-19-1b162d?style=flat-square&labelColor=0d0b14">
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/typescript-5.9-1b162d?style=flat-square&labelColor=0d0b14">
  <img alt="Local-first" src="https://img.shields.io/badge/default_mode-local--first-5b3fa8?style=flat-square&labelColor=0d0b14">
</p>

---

## Preview

The default build runs completely in the browser with no account, database, or API key. It ships with a fictional Bengaluru software case (**NOVA Technologies**, ₹240L opening balance, 11 hires in June finishing at `−₹2L`).

<p align="center">
  <img src="docs/assets/screenshots/home-desktop.png" alt="Butterfly overview screen displaying the 3D wireframe butterfly particle canvas and the featured NOVA Technologies scenario" width="100%">
</p>

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/simulator-desktop.png" alt="Butterfly simulator view comparing Historical (-₹2L) against Alternative (₹56L) with hiring, marketing, and launch controls" width="100%">
      <p align="center"><sub><strong>Simulator.</strong> Historical (<code>−₹2L</code>) vs. hiring freeze (<code>₹56L</code>, <code>+₹58L</code>).</sub></p>
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/uncertainty-desktop.png" alt="Butterfly uncertainty tab showing 1,000 paired Monte Carlo trajectories fanning out from June" width="100%">
      <p align="center"><sub><strong>Uncertainty.</strong> 1,000 paired trials sharing identical seeded shocks.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/reverse-search-desktop.png" alt="Butterfly reverse search showing 529 of 1,485 qualifying plans ranked by smallest change, highest reserves, and strongest revenue" width="100%">
      <p align="center"><sub><strong>Reverse search.</strong> Filters 1,485 strategies to three distinct optima.</sub></p>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/mobile-home.png" alt="Butterfly responsive mobile overview at 390px viewport width" width="46%">
      <p align="center"><sub><strong>Responsive layout.</strong> Verified at <code>390×844</code> with reduced motion.</sub></p>
    </td>
  </tr>
</table>

---

## Why this exists

Spreadsheet scenario tabs drift apart, hide rounding errors, and compare alternatives under different random draws. Butterfly keeps the math deterministic and inspectable:

- **One integer-scaled engine.** [`lib/engine.ts`](lib/engine.ts) computes monthly balances in scaled integer units (`1e7` per ₹ lakh) so cash conservation holds exactly across every month.
- **Paired Monte Carlo shocks.** Both the historical and alternative plans experience the same seeded sequence of triangular productivity, efficiency, and demand shocks, isolating the policy difference from simulation noise.
- **Constrained inverse search.** Instead of manually dragging sliders until December cash turns positive, reverse search evaluates the entire discrete policy grid (`1,485` unique combinations) and returns distinct feasible optima.
- **Private by default.** Ledgers, CSV/XLSX/PDF imports, English OCR, and MiniLM phrase matching execute on-device. Optional cloud sync and Gemini commentary are disabled until explicitly configured.

## Capabilities

| Area | What is implemented | Primary module |
| --- | --- | --- |
| Counterfactual ledger | 12-month simulation across hiring count (`0–11`), start month (`Jun–Sep`), monthly marketing (`₹0–10L`), launch timing (`Aug–Oct`), and revenue penalty (`₹0–18L`) | [`lib/engine.ts`](lib/engine.ts) |
| Paired uncertainty | Seeded LCG running `1,000` paired trials with P5 / P50 / P95 bands | [`lib/engine.ts`](lib/engine.ts), [`lib/trials.worker.ts`](lib/trials.worker.ts) |
| Reverse search & Pareto | Full discrete search (`1,485` candidates) plus 9-dimension single/pair-move Pareto frontier and paired first-difference bootstrap | [`lib/engine.ts`](lib/engine.ts), [`lib/frontier.ts`](lib/frontier.ts) |
| Local phrase interpreter | Deterministic grammar for edits and queries (e.g., *"Hire 4 in July, marketing ₹3L, launch in October"*) plus optional quantized MiniLM preset matching | [`lib/decisions.ts`](lib/decisions.ts), [`public/models/minilm`](public/models/minilm) |
| Document ingestion | Client-side CSV, XLSX (first sheet), PDF text, and English OCR (Tesseract.js) with unit normalization, transposed-table detection, and manual preview before apply | [`lib/tables.ts`](lib/tables.ts), [`app/Importer.tsx`](app/Importer.tsx) |
| Lab & branching | Named snapshots (up to `25` locally in `localStorage`), JSON import/export, three-way merge preserving branch ancestry, and audit replay | [`lib/worlds.ts`](lib/worlds.ts), [`lib/evidence.ts`](lib/evidence.ts) |
| Optional cloud & AI | Owner-only Gemini 3.1 Flash-Lite analysis (or local Ollama), private Vercel Blob attachment (`3 MiB` cap), and Firebase Google workspaces with revision-locked Firestore rules | [`app/api/investigate/route.ts`](app/api/investigate/route.ts), [`app/api/archive/route.ts`](app/api/archive/route.ts), [`firestore.rules`](firestore.rules) |

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/architecture-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/diagrams/architecture-light.svg">
    <img alt="Butterfly system architecture diagram showing browser-first engine, lazy local assets, and optional owner-only cloud boundaries" src="docs/assets/diagrams/architecture-dark.svg" width="100%">
  </picture>
</p>

1. **Default path (zero server secrets):** Next.js serves the client bundle and static runtime assets copied by [`scripts/assets.mjs`](scripts/assets.mjs). All simulation math, file parsing, OCR, and phrase matching run in the browser.
2. **Optional owner path:** When explicitly enabled via environment variables, `/api/investigate` and `/api/archive` verify Firebase ID tokens against Google's RS256 JWKS, require `sign_in_provider === "google.com"` and `email_verified === true`, and match the lowercase hex SHA-256 of the owner email in [`lib/owner.ts`](lib/owner.ts).

Read the full breakdown of data flow, arithmetic guarantees, and trade-offs in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Quick start

Requires **Node 22.x** (`22.18+` recommended) and **npm 11**. No API keys or external services are needed.

```sh
npm ci --ignore-scripts
npm run build
npm start -- --hostname 127.0.0.1 --port 3243
```

Open `http://127.0.0.1:3243`. For development:

```sh
npm run dev -- --hostname 127.0.0.1
```

Both `predev` and `prebuild` run [`scripts/assets.mjs`](scripts/assets.mjs), which copies version-matched worker and WASM runtime files from `node_modules` into `public/`.

### First investigation

1. Select **Open simulator** on the NOVA Technologies case.
2. Compare **Historical** (11 hires in June, closing at `−₹2L`) against **Hiring freeze** (0 hires, closing at `₹56L`).
3. Switch to **Uncertainty** to inspect the `1,000` paired draws and P5–P95 envelope.
4. Open **Reverse search** to filter all `1,485` strategies by minimum closing cash, headcount, and revenue floor.
5. Open **Investigator** and test a structured edit such as `Hire 4 in July, marketing ₹3L, launch in October`.

## Stack

| Layer | Technology | Role in Butterfly |
| --- | --- | --- |
| Framework & UI | Next.js `^16`, React `~19.3`, TypeScript `^5.9` | App Router shell, static asset serving, two optional API routes |
| Visuals | Three.js / React Three Fiber `^9`, d3-scale, d3-shape, Motion | 3D wireframe butterfly canvas, SVG cash timelines, transitions |
| State & validation | Zustand, Zod | Client workspace state and strict runtime schemas for plans, ledgers, and API payloads |
| On-device ingestion & ML | PapaParse, `read-excel-file`, `pdfjs-dist`, `tesseract.js`, `@huggingface/transformers` | Local CSV/XLSX/PDF parsing, English OCR, and quantized MiniLM phrase matching |
| Optional backend | Firebase Auth/Firestore, `jose`, `@vercel/blob` | Google sign-in, RS256 JWKS verification, revision-locked private sync, owner attachment storage |

## Verification

Run the local checks from the repository root:

```sh
npm test       # 36 Node tests via tsx --test
npm run check  # tsc --noEmit
npm run build  # Asset copy + Next.js production build
```

Observed results on this workstation (`Node v22.18.0`, `npm 11.12.1`):

- `npm test`: **36 passed, 0 failed** (covers reconciliation, search, paired trials, Pareto frontier, unit normalization, document chat consent, legacy JSON compatibility, three-way merge, and closed-fail API guards).
- `npm run check`: **exit 0, no type errors**.
- Headless Chrome capture (`1440×900` and `390×844`): **0 console or page errors**.

Additional browser suites (`npm run smoke`, `npm run documents`, `scripts/release.mjs`) and prior release measurements are documented in [`VERIFICATION.md`](VERIFICATION.md) and [`docs/DOCUMENTATION-AUDIT.md`](docs/DOCUMENTATION-AUDIT.md).

## Project layout

```text
app/
  page.tsx, Studio.tsx, Worlds.tsx   # Main simulator, Lab, and branch views
  Sensitivity.tsx, Frontier.tsx      # 132-cell grid and Pareto trade-off explorer
  Importer.tsx, Assistant.tsx        # CSV/XLSX/PDF/OCR import and local Investigator
  api/investigate/route.ts           # Optional Gemini / Ollama route (origin-pinned)
  api/archive/route.ts               # Optional owner-only private Vercel Blob route
lib/
  engine.ts, frontier.ts, worlds.ts  # Core math, search, paired trials, bootstrap
  decisions.ts, tables.ts            # Local NL grammar and table extractor
  evidence.ts, operations.ts         # Three-way merge, audits, domain calibration
  owner.ts, cloud.ts                 # Firebase RS256 JWKS verification and client init
public/
  models/minilm/                     # Bundled quantized MiniLM ONNX weights
  ocr/eng.traineddata                # Bundled Tesseract English fast data
  notices/                           # Apache 2.0, Geist, and Instrument Serif notices
docs/                                # Architecture, configuration, audit, visual assets
tests/                               # 9 Node test files (36 assertions)
```

## Security & limitations

- **Local-only data retention:** Signing out of an optional Google account does not wipe `localStorage`. Export JSON before switching cases, origins, or users.
- **Per-instance cooldown:** [`app/api/investigate/route.ts`](app/api/investigate/route.ts) enforces a 12-second in-memory cooldown per server instance. There is no distributed rate limiter.
- **Pinned production origin:** `/api/investigate` restricts production requests to `butterfly-nova-studio.vercel.app`. Forked deployments must update that host check intentionally.
- **Model scope:** Imported ledgers reuse NOVA's 2026 schedule and hiring/marketing assumptions. Outputs are conditional scenario illustrations, not empirical forecasts or financial advice.
- **Unverified environments:** Physical iOS/Android/Safari devices, real multi-account Firestore collaboration, and free-quota exhaustion behavior remain untested. See [`VERIFICATION.md`](VERIFICATION.md#operational-limits) for details.

## Configuration & deployment

Environment variables, Firestore rule guarantees, and Vercel/Firebase setup steps live in [`docs/CONFIGURATION.md`](docs/CONFIGURATION.md). All cloud integrations are disabled by default; keep billing disconnected on free-tier Gemini and Firebase Spark projects.

## Attribution & asset terms

Third-party model weights, WASM runtimes, and font licenses are recorded in [`THIRD-PARTY.md`](THIRD-PARTY.md) and [`public/notices/`](public/notices/). All included financial records (`NOVA Technologies`, [`NOVA.csv`](NOVA.csv)) are fictional.
