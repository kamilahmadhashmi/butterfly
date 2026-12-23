# Architecture

This document explains how Butterfly's simulation engine, local document pipeline, and optional cloud boundaries fit together. Every claim maps directly to source files in this repository.

## Design goals

1. **Zero required backend.** The application must run useful simulations, searches, and document imports without accounts, databases, or API keys.
2. **Exact monthly cash conservation.** Repeated arithmetic across 12 months and 1,000 trials must not drift due to floating-point rounding.
3. **Comparable uncertainty.** Alternative policies must be evaluated against identical random draws so outcome differences reflect policy choices rather than Monte Carlo noise.
4. **Strict fail-closed boundaries.** Optional AI and storage routes return `403`, `404`, or `503` unless explicitly enabled, origin-matched, and owner-verified.

## Core engine (`lib/engine.ts`)

### State schema & constraints

A `Plan` is validated strictly with Zod:

| Field | Range | Meaning |
| --- | --- | --- |
| `hires` | integer `0..11` | New hires added from `start` onward |
| `start` | integer `5..8` | Zero-indexed hiring start month (`Jun..Sep`; fixed to `5` when `hires === 0`) |
| `budget` | integer `0..10` | Monthly marketing spend in ₹ lakh from July onward |
| `launch` | integer `7..9` | Zero-indexed launch month (`Aug..Oct`) |
| `loss` | number `0..18` | Revenue penalty in ₹ lakh at zero hiring capacity |

Feasibility is enforced by `possible(p)`:

```ts
export const possible = (p: Plan) =>
  p.launch !== 7 || (p.hires >= 8 && p.start === 5);
```

An August launch (`index 7`) requires at least 8 hires starting in June (`index 5`).

### Integer-scaled cash reconciliation

Balances are scaled by `1e7` (`paise`) inside `simulate()` before accumulating monthly net cash flow (`cash += income - costs`), then divided back by `1e7` for display. This prevents binary floating-point drift across iterative additions and ensures exact equality in reconciliation tests.

### Hiring ramp & lag equations

For each month `i ∈ [0..11]`:

- `capacity = min(1, (hired / 11) * min(1, (i - p.start + 1) / 4) + extraCapacity)` — new hires ramp linearly over four months.
- `payroll = i < 5 ? 0 : 10 - (hired * 10) / 11` — payroll savings start in June relative to the 11-hire baseline.
- `campaign = i < 6 ? 0 : 5 - p.budget` — marketing budget deltas start in July.
- `demand = i >= 7 ? (p.budget - 5) * 0.26 * (i - 6) * efficiency : 0` — demand effects lag by one month.
- `gap = i >= 8 ? p.loss * (1 - capacity) * productivity : 0` — revenue penalty begins in September.
- `timing` adds `1.5` from August onward for an early August launch, or `-5` in September for a delayed October launch.

### Exhaustive reverse search

`search()` iterates over the full discrete grid:

- `hires = 0`: `1 × 11 × 3 = 33` policies (`start` fixed at `5`)
- `hires = 1..11`: `11 × 4 × 11 × 3 = 1,452` policies
- **Total checked:** `1,485` unique strategies

Feasible plans must maintain positive cash in every month and meet closing cash, headcount, and revenue floors. Qualifying plans are ranked by fewest levers changed, smallest normalized adjustment size, and highest closing cash. Up to three distinct suggestions are surfaced: *Smallest change*, *Highest reserves*, and *Strongest revenue*.

### Paired Monte Carlo trials

`trials()` uses a deterministic linear congruential generator (`state = (Math.imul(1664525, state) + 1013904223) >>> 0`) and centered triangular draws (`rnd() - rnd()`). Each of the `1,000` iterations draws `(productivity, efficiency, shock)` once and feeds those exact parameters to both the alternative plan and `base`. Percentiles P5, P50, and P95 are taken at sorted indices `49`, `499`, and `949`.

## Frontier & bootstrap risk (`lib/frontier.ts`)

- **`frontier()`** explores single- and pair-moves across 9 policy dimensions (`hires`, `start`, `launch`, `budget`, `price`, `retain`, `market`, `contract`, `lag`) without assuming external financing, returning only Pareto non-dominated plans.
- **`replayRisk()`** runs `500` seeded resamples of paired, centered first differences from the ledger's historical `income` and `cost` series, preserving contemporaneous dependence between revenue and spending shocks.
- **`scoreboard()`** summarizes every branch in an experiment with closing cash, lowest month, receipts, and debt.

## Document ingestion (`lib/tables.ts`)

`extractTable()` accepts raw text extracted from CSV, XLSX (first sheet via `read-excel-file`), PDF (`pdfjs-dist`), or English OCR (`tesseract.js`).

- Rejects mixed units (`crore`, `lakh`, `thousand`, `rupee`) unless the explicit `scale` matches.
- Rejects mixed calendar years and invalid dates (e.g., Feb 30).
- Detects both long tables (months as rows) and transposed wide tables (12 months across the header row).
- Normalizes column aliases (`sales`, `receipts`, `turnover`, `opex`, `spend`, etc.) and requires one unambiguous revenue series and one expense series.
- Never mutates the active workspace until the user confirms the normalized preview.

## Local phrase interpreter (`lib/decisions.ts`)

`interpret()` parses natural-language adjustments using a strict regex grammar before any model is invoked. It converts number words (`zero..eleven`), extracts headcount, hiring month, launch month, marketing budget, penalty, and relative deltas, validates the resulting `Plan` against `schema` and `possible()`, and computes exact December balance and runway deltas. Phrases that don't match the grammar fall back to optional local quantized MiniLM preset matching (`public/models/minilm/`).

## Collaboration & state integrity (`lib/evidence.ts`)

- Local storage holds one active case and up to `25` named branches.
- `mergeExperiments()` implements a three-way structural merge across exported/published revisions, preserving branch ancestry (`parent`, `forkMonth`) and throwing on overlapping edits or changed ancestry.
- Legacy `butterfly` JSON exports load with neutral extensions for backward compatibility.

## Optional server boundaries

1. **`lib/owner.ts`**: Verifies Firebase ID tokens against Google's remote JWKS using `jose` (`RS256`), requiring `audience`, `issuer`, `exp`, `iat <= now`, `auth_time <= now`, `sign_in_provider === "google.com"`, `email_verified === true`, and an exact SHA-256 hex match against `OWNER_EMAIL_SHA256`.
2. **`app/api/investigate/route.ts`**: Validates request origin (`localhost`/`127.0.0.1` in non-Vercel dev, or `butterfly-nova-studio.vercel.app` in Vercel production), enforces `content-type: application/json`, `90 KB` body cap, `12s` per-instance cooldown, strict Zod schemas for `input`, `chat`, and `documentChat`, and calls either Gemini 3.1 Flash-Lite or local Ollama (`qwen2.5:1.5b`).
3. **`app/api/archive/route.ts`**: Exposes `GET`, `PUT`, and `DELETE` for a single private Vercel Blob object (`owners/<uid>/source.bin`) capped at `3 MiB`, returning `private, no-store` and `X-Content-Type-Options: nosniff`.
4. **`firestore.rules`**: Isolates `/users/{uid}/scenarios/current` to the verified Google owner with monotonic revision checks, `/reviews/{room}` to owner + invited guest with append-only notes (max 40), and `/studios/{studio}` to owner/editor/viewer roles with immutable history slots (`previous`, `older`, `oldest`) and owner-only approval.

## Trade-offs

- **Bundled local assets vs. initial repo size:** Keeping quantized MiniLM ONNX (~23 MB) and Tesseract English data (~4 MB) in `public/` keeps default features offline-capable, while `scripts/assets.mjs` copies runtime JS/WASM files from `node_modules` at build time to keep Git history lean.
- **Per-instance cooldown vs. distributed store:** Using an in-memory timestamp (`let last = 0`) in `/api/investigate` avoids provisioning Redis for a personal single-owner deployment, at the cost of no cross-instance rate limiting.
- **Deterministic grammar vs. open-ended LLM edits:** Strict regex parsing in `lib/decisions.ts` rejects ambiguous phrases (`%`, `crore`, out-of-range months) rather than guessing financial edits.
