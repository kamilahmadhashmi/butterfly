<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero/hero-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero/hero-light.svg">
    <img alt="Butterfly — local-first counterfactual financial decision lab showing NOVA cash trajectories diverging from June" src="docs/assets/hero/hero-dark.svg" width="100%">
  </picture>
</p>

<p align="center">
  <strong>Butterfly</strong> is a local-first simulator for exploring business decisions.<br>
  Replay a 12-month ledger, change a decision and trace its effect on cash, staffing and capacity. Project the next 1–60 months and compare alternatives in ₹ lakh.
</p>

<p align="center">
  <a href="https://butterfly-nova-studio.vercel.app"><strong>Live demo</strong></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/CONFIGURATION.md">Configuration</a> ·
  <a href="docs/UNIFIED-MODEL-GUIDE.md">Model guide</a> ·
  <a href="docs/ROADMAP-PROGRESS.md">Release report</a>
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

The core simulator runs in your browser without an account, database or API key. It ships with a fictional Bengaluru software case (**NOVA Technologies**, ₹240L opening balance, 11 hires in June finishing at `−₹2L`).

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

- **Monthly reconciliation.** [`lib/engine.ts`](lib/engine.ts) computes monthly balances in scaled integer units (`1e7` per ₹ lakh) so cash conservation holds exactly across every month.
- **Paired Monte Carlo shocks.** Both the historical and alternative plans experience the same seeded sequence of triangular productivity, efficiency, and demand shocks, isolating the policy difference from simulation noise.
- **Constrained inverse search.** Instead of manually dragging sliders until fiscal year-end cash turns positive, reverse search evaluates the entire discrete policy grid (`1,485` unique combinations) and returns distinct feasible optima.
- **Private by default.** Ledgers, CSV/XLSX/PDF imports, English OCR, and MiniLM phrase matching execute on-device. Optional cloud sync and Gemini commentary are disabled until explicitly configured.

## Capabilities

| Area | What is implemented | Primary module |
| --- | --- | --- |
| Counterfactual ledger | 12-month simulation across hiring count (`0–11`), start month (periods 6–9), monthly marketing (`₹0–10L`), launch timing (periods 8–10), and revenue penalty (`₹0–18L`) | [`lib/engine.ts`](lib/engine.ts) |
| Paired uncertainty | Seeded LCG running `1,000` paired trials with P5 / P50 / P95 bands | [`lib/engine.ts`](lib/engine.ts), [`lib/trials.worker.ts`](lib/trials.worker.ts) |
| Reverse search & Pareto | Full discrete search (`1,485` candidates) plus 9-dimension single/pair-move Pareto frontier and paired first-difference bootstrap | [`lib/engine.ts`](lib/engine.ts), [`lib/frontier.ts`](lib/frontier.ts) |
| Local phrase interpreter | Deterministic grammar for edits and queries (e.g., *"Hire 4 in July, marketing ₹3L, launch in October"*) plus optional quantized MiniLM preset matching | [`lib/decisions.ts`](lib/decisions.ts), [`public/models/minilm`](public/models/minilm) |
| Document ingestion | Local CSV, TXT, selectable XLSX worksheets, PDF text and English OCR for scans. Review units, transposed tables and individual cells before applying | [`lib/tables.ts`](lib/tables.ts), [`app/Importer.tsx`](app/Importer.tsx) |
| Lab & branching | Named snapshots (up to `25` locally in `localStorage`), JSON import/export, three-way merge preserving branch ancestry, and audit replay | [`lib/worlds.ts`](lib/worlds.ts), [`lib/evidence.ts`](lib/evidence.ts) |
| Optional cloud & AI | Owner-only Gemini 3.1 Flash-Lite analysis (or local Ollama), private Vercel Blob attachment (`3 MiB` cap), and Firebase Google workspaces with revision-locked Firestore rules | [`app/api/investigate/route.ts`](app/api/investigate/route.ts), [`app/api/archive/route.ts`](app/api/archive/route.ts), [`firestore.rules`](firestore.rules) |

## From a ledger to a decision

### Import and review

Choose **Import data** and set the fiscal start month. For an April 2025–March 2026 ledger, select April and 2025. Older ledgers default to January. Choose rupees, thousands, lakh or crore as the source unit. Butterfly displays results in ₹ lakh.

- Select a worksheet or a PDF range of up to 20 pages. For a skewed scan, adjust rotation and retry enhanced OCR. You can cancel reading.
- For reports with several tables, open **Select a table from the source**. Choose a suggested table or specify numbered lines and a separate header. Review the receipts and costs for all 12 months. Source references and reviewed edits help trace figures back to the file.
- Check opening cash and the hiring ramp, payroll, campaign and launch assumptions. Export your current workspace before replacing a case. The importer needs one complete monthly revenue and expense series. Verify uncertain OCR values against the original.

### Explore the Lab

Use **Lab → Operations → Projection studio** to capture the selected branch’s closing position. The [monthly engine](lib/monthly-engine.ts) settles cash for both the historical replay and the forecast. The unified timeline flags a date gap or opening adjustment. Recapture the snapshot when you want later Lab edits reflected in the forecast.

| Tool | What you can do |
| --- | --- |
| Projection branches | Choose Software, Distribution or Services assumptions. Fork up to 12 branches including the baseline. Model seasonal demand, price response, hiring ramps, procurement, delivery, collections and loans. Undo or redo changes during the session. |
| Relationship graph | Connect up to 32 nodes with 12 weighted inputs each. Use branch drivers and prior balances, inspect monthly values and test how changing one weight affects cash and revenue. Cycles and duplicate output targets are rejected. |
| Departments | Allocate demand across up to 24 departments and 16 shared resources. Compare proportional, priority and fair-share allocation. Inspect fulfilled demand, fixed costs and monthly resource use. |
| Optimization | Try 99 staff and price combinations or vary up to eight drivers. Set cash, revenue, debt and unmet-demand constraints. Rank feasible plans by closing cash, minimum cash or revenue, then fork a result. |
| Evidence and risk | Compare forecasts on held-out months, record assumptions and sources, and explore shocks, regret and sensitivity. Paired trials use the same random draws across alternatives. |
| Reports and recovery | Export a replayable projection JSON, monthly CSV or printable report with a snapshot fingerprint. Use a workspace JSON backup to restore a case. |

**Choosing a search method.** Exact search checks every point in a grid of up to 4,096 combinations. Adaptive search samples larger grids and refines promising candidates with a budget of 512, 2,048 or 4,096 evaluations. It can miss better plans. Review graph outputs that override search fields. Both searches run locally and can be cancelled.

**Decision replay.** Watch 12 scenes, pause, scrub or jump to a scene. Playback uses short crossfades and respects reduced motion. The overview butterfly suspends rendering while hidden or offscreen.

**Optional AI.** The local interpreter works without Gemini. When configured, the verified owner can ask Gemini about NOVA, a selected Lab policy or reviewed document figures. Review the data before granting consent. Document chat sends the question and reviewed figures to the configured provider. The original file and its name stay out of that request. Keep sensitive information out of prompts.

See the [model guide](docs/UNIFIED-MODEL-GUIDE.md) and [Projection Studio walkthrough](docs/PROJECTION-STUDIO.md) for calculations, limits and examples.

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
npm test       # Node tests via tsx --test
npm run check  # tsc --noEmit
npm run build  # Asset copy + Next.js production build
```

The [latest recorded release](docs/ROADMAP-PROGRESS.md) passed **69 tests across 16 files**, type checking and the production build. Chrome checks covered fiscal imports, projections, graph sensitivity, resource allocation, adaptive search and keyboard navigation. Automated accessibility scans reported no violations in the tested views.

To repeat browser checks, start the app using the quick start above. In a second terminal with Chrome installed, set `APP_URL` to the running app. For example, in PowerShell run

```powershell
$env:APP_URL = "http://127.0.0.1:3243"
$env:STRICT_A11Y = "yes"
node scripts/unified-smoke.mjs
node scripts/advanced-quality-smoke.mjs
node scripts/document-fixtures.mjs
node scripts/cinema-smoke.mjs
node scripts/accessibility-rehearsal.mjs
node scripts/screen-reader-check.mjs
```

The screen-reader script checks Chrome’s accessibility tree. Spoken output still needs a listening test. [Earlier verification notes](VERIFICATION.md) and the [documentation audit](docs/DOCUMENTATION-AUDIT.md) describe previous releases.

## Project layout

```text
app/
  page.tsx, Studio.tsx, Worlds.tsx   # Main simulator, Lab, and branch views
  Sensitivity.tsx, Frontier.tsx      # 132-cell grid and Pareto trade-off explorer
  ProjectionStudio.tsx               # Forecasts, graph, departments and optimization
  Cinema.tsx, Wings.tsx              # Decision replay and overview rendering
  Importer.tsx, Assistant.tsx        # CSV/XLSX/PDF/OCR import and local Investigator
  api/investigate/route.ts           # Optional Gemini / Ollama route (origin-pinned)
  api/archive/route.ts               # Optional owner-only private Vercel Blob route
lib/
  engine.ts, frontier.ts, worlds.ts  # Core math, search, paired trials, bootstrap
  monthly-engine.ts, projection.ts    # Cash settlement, branch forecasts and search
  relationship-graph.ts, organization.ts # Relationships and resource allocation
  decisions.ts, tables.ts            # Local NL grammar and table extractor
  evidence.ts, operations.ts         # Three-way merge, audits, domain calibration
  owner.ts, cloud.ts                 # Firebase RS256 JWKS verification and client init
public/
  models/minilm/                     # Bundled quantized MiniLM ONNX weights
  ocr/eng.traineddata                # Bundled Tesseract English fast data
  notices/                           # Apache 2.0, Geist, and Instrument Serif notices
docs/                                # Architecture, configuration, audit, visual assets
tests/                               # Simulation, document, workspace and API tests
```

## Security & limitations

- **Local-only data retention:** Signing out of an optional Google account does not wipe `localStorage`. Export JSON before switching cases, origins, or users.
- **Per-instance cooldown:** [`app/api/investigate/route.ts`](app/api/investigate/route.ts) enforces a 12-second in-memory cooldown per server instance. There is no distributed rate limiter.
- **Pinned production origin:** `/api/investigate` restricts production requests to `butterfly-nova-studio.vercel.app`. Forked deployments must update that host check intentionally.
- **Model scope:** Fiscal dates and business assumptions are configurable. Results depend on the supplied assumptions. Graphs and sensitivity checks cannot establish causality or guarantee real-world outcomes.
- **Unverified environments:** Physical iOS/Android/Safari devices, real multi-account Firestore collaboration, and free-quota exhaustion behavior remain untested. See [`VERIFICATION.md`](VERIFICATION.md#operational-limits) for details.

## Configuration & deployment

Environment variables, Firestore rule guarantees, and Vercel/Firebase setup steps live in [`docs/CONFIGURATION.md`](docs/CONFIGURATION.md). All cloud integrations are disabled by default; keep billing disconnected on free-tier Gemini and Firebase Spark projects.

## Attribution & asset terms

Third-party model weights, WASM runtimes, and font licenses are recorded in [`THIRD-PARTY.md`](THIRD-PARTY.md) and [`public/notices/`](public/notices/). All included financial records (`NOVA Technologies`, [`NOVA.csv`](NOVA.csv)) are fictional.
