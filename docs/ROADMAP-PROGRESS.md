# Butterfly release progress

## Scope

This record tracks the Desktop source against `BUTTERFLY-A-TO-Z-ROADMAP.md`. The prototype remains designed for free-tier operation. Provider quotas and availability can change. No paid service or billing upgrade is required by the changes below.

## Expanded quality release

- Production `2aUcGpF3JfcGrPZytkUL2vBJMD5e` reached Ready and was aliased to [Butterfly](https://butterfly-nova-studio.vercel.app/).
- Added adaptive search across eight possible drivers, bounded by an evaluation budget. Results are sampled and do not guarantee a global optimum.
- Expanded organization models to 24 departments and 16 resources, with fair-share allocation. Graphs support 32 nodes and 12 inputs per node. Added a branch sensitivity check for individual input weights.
- Added source-line selection and numbered previews for multi-table documents, with page and line provenance retained. Document reading can be cancelled.
- TypeScript, 69 automated tests and the production build passed. Live browser checks covered the new flows, phone and desktop layouts, and strict accessibility scans. A narrow-screen keyboard issue in the sensitivity table was found and fixed before the final release.
- Screen-reader speech, physical-device performance and independent causal validation remain unverified. No billing upgrade or new paid service was used.

See [the unified model guide](UNIFIED-MODEL-GUIDE.md) for the new behavior and limits.

## Unified model release

- Production `GfGJp3SaoMr2CNN3ZgCmDUCAVoTJ` is aliased to [Butterfly](https://butterfly-nova-studio.vercel.app/). The preceding preview and production build reached Ready before the final replay transition update.
- Added the shared monthly settlement runner, fiscal start months, a continuous timeline view, editable relationship graphs, department resource allocation and cancellable multi-variable optimization.
- Added PDF page selection, enhanced OCR rotation, split-cell extraction and source references. A real public financial scan and a selected page of its source PDF were tested. Mixed tables without both required series remain subject to manual review.
- Reduced cinematic rendering work, added a short crossfade during playback and suspended the hero's WebGL animation when offscreen. All twelve scenes and natural scene progression were tested with reduced motion on and off.
- TypeScript, the production build and 65 automated tests passed. Browser rehearsals at 390 and 1440 pixels covered fiscal imports, graph edits, departments, search, exports and replay. Automated accessibility scans found no violations in the tested views. Chrome's accessibility tree and keyboard navigation were checked.
- Windows Narrator did not remain available for a reliable spoken-output rehearsal. Human listening with a screen reader remains unverified. Physical-device performance and independent causal validation also remain outside the evidence collected here.
- No billing upgrade or new paid service was used.

See [the unified model guide](UNIFIED-MODEL-GUIDE.md) for model behavior and limitations. Earlier release records below describe the state at those releases.

## Work completed in order

### Current extension

- Added a separate 12–60 month Projection Studio under Lab → Operations. It models product, procurement and delivery constraints, price response, seasonal demand, staff cohorts, collection delays, financing and monthly cash reconciliation.
- Added editable industry assumptions, branch ancestry, undo/redo, bounded staff/price search, relationship evidence notes, JSON/CSV exports and a printable report with a snapshot fingerprint. Projection snapshots are included in the Lab workspace and its exports.
- Added local Firestore emulator checks for owner, editor, viewer, outsider, unverified identity, revocation, approval and stale revisions. These use simulated identities and do not replace a real two-account sign-in rehearsal.
- Browser checks cover projection editing, branching, search, import/export, print content and persistence at 390 and 1440 pixels. All twelve replay scenes and scrubbing were exercised with reduced motion enabled and disabled.
- The projection remains separate from the original twelve-month simulator. Its fixed relationship structure and illustrative assumptions do not establish causal effects. Independent evidence, arbitrary fiscal calendars and physical-device motion measurements remain open.

### Current production release

- Preview `E3rYMk9zfJ2xE6bGZ6nULV1BAePp` and production `2edHXPZ9ezHZJcz76pK5zv9PgJo4` reached Ready. Production is aliased to [Butterfly](https://butterfly-nova-studio.vercel.app/).
- TypeScript, the production build and all 56 unit tests passed. Projection and replay browser checks passed locally and on production. The Firestore permission rehearsal passed against the local emulator.
- Production document checks passed for a synthetic image, spreadsheet and PDF, including anonymous endpoint denial. Import correction, year, persistence, dossier and layout checks passed at 390 and 1440 pixels. The Gemini control was visible in the production Lab.
- No billing upgrade, production Firestore rule change or new Gemini configuration was made in this release. Live authenticated Gemini verification remains recorded in the preceding release. Physical-device performance and real two-account collaboration remain unverified.

| Area | Delivered | Acceptance evidence and remaining work |
| --- | --- | --- |
| A–C · Baseline and contract | Existing NOVA flows and legacy exports retained. Optional model settings, source locations and calendar year added to the ledger. | Unit tests cover legacy replay and schema validation. Production deployment recorded below. |
| D · Scenario Studio | CSV, sheet, PDF and image extraction retain local source locations. Reviewers can edit individual amounts and see which cells were edited. Calendar year is selectable. Hiring ramp, payroll, campaign and launch assumptions are configurable. | Parser and provenance tests pass. Full scan/PDF/XLSX browser fixture rehearsal and arbitrary fiscal calendars remain open. |
| E · Simulation | Existing branch ancestry, comparison, loan, lag, events and search remain available. Year labels follow the imported calendar. | Reconciliation and replay tests cover the existing engine. The primary simulator still uses twelve January–December periods and bounded NOVA decision controls. Longer projections run separately in Operations. A unified arbitrary-horizon engine remains open. |
| F · Evidence | Added walk-forward forecast comparison with July–September selection and October–December holdout. Added pre-period trend and an explicit assumed-bias sensitivity calculation to the comparison-group view. | Synthetic linear and no-holdout-leakage tests cover forecast selection. These checks do not establish causal identification. Richer graph evidence and independently validated distributions remain open. |
| G · AI | Owner Gemini chat can analyze a selected Lab policy and recomputed monthly figures after review and consent. Source names and raw documents are excluded. Changing branch data resets the chat. | Mocked API tests check consent, strict input and payload privacy. Live owner Lab and document responses were verified with synthetic NOVA figures. AI suggestions remain advisory. |
| H · Motion | Replay reflects the configured hiring ramp and responds to changes in reduced-motion preferences. Existing twelve scenes retain playback, scene selection and scrubbing. | Device and individual scene acceptance recordings remain open. Physical GPU/mobile measurements are unavailable here. |
| I · Workspace | Added explicit removal of Butterfly browser data with confirmation. Cloud copies and authentication remain separate. Existing revision and role controls remain in place. | Storage isolation and merge tests cover local behavior. Separate-account permission, revocation and conflict rehearsal remains open. |
| J · Organisation | Software, Distribution and Services projections and a versioned, timestamped local JSON adapter with freshness warnings. | Projection, timestamp and seeded replay tests cover the adapter. Richer shared-resource models and independent industry validation remain open. |

## Original system register

| ID | System | Current evidence | Status |
| --- | --- | --- | --- |
| F01 | Scenario Studio | Import review, provenance and schema tests | Partial |
| F02 | Timeline Engine | Branch ancestry, replay and rewind | Partial |
| F03 | Intervention Engine | Validated bounded policies and previews | Partial |
| F04 | Causal Graph | Assumed links and comparison-group diagnostics | Partial |
| F05 | Simulation Engine | Reconciliation, debt and lag tests | Partial |
| F06 | Reality Comparison | Branch charts and scoreboards | Partial |
| F07 | Uncertainty Lab | Paired seeded trials and percentile bands | Partial |
| F08 | Reverse Butterfly | Bounded feasible search and tradeoffs | Partial |
| F09 | Stress Laboratory | Shock, regret and sensitivity tests | Partial |
| F10 | AI Investigator | Local analysis and consent-gated Gemini requests | Partial |
| F11 | Decision Report | Print, CSV and replayable audit exports | Partial |
| F12 | Collaborative Workspace | Role checks, revision checks and merge tests | Partial |

## Release checks

Run `npm run check`, `npm test`, and `npm run build` from the project folder. Use synthetic data for browser and provider checks. Keep local exports before replacing a workspace. Roll back a deployment through the existing Vercel project’s deployment history if a release fails.

### Recorded release

- Source base `e79eee1` with local changes. Changes remain uncommitted in the Desktop folder.
- Preview `8AUacqEePKNGyC15sBkNCoGZBQmf` built successfully.
- Production `HmstAfB37W3gjaJWwZ5cWCs7pFYf` is aliased to [Butterfly](https://butterfly-nova-studio.vercel.app/).
- TypeScript, 47 unit tests and the production build passed.
- Chrome checks at 390 and 1440 pixels passed locally and on production for import, editing, year, persistence, Dossier and layout. The live Gemini branch control was visible.
- Production release checks passed at 360, 768 and 1440 pixels for simulator, sensitivity, investigator and import. A PDF table was extracted. The automated sensitivity accessibility scan reported no violations. Local image OCR, XLSX and PDF smoke checks passed.
- An authenticated owner tested the Lab and document Gemini flows with fictional NOVA data. The document response correctly reconciled 240 + 184 − 426 = −2 lakh. The public AI endpoint returned HTTP 403 without authentication.
- Vercel reported the team plan as Hobby. No billing upgrade was made. Firebase and Google usage limits were not independently verified in this release.
- A temporary Vercel automation bypass created by the preview-check command was revoked. No bypass entries remained afterward.

The roadmap’s remaining acceptance evidence includes browser accessibility and failure rehearsals, source document fixtures, real two-account collaboration, live owner AI verification, production deployment confirmation, and measured device performance. These are tracked separately from passing unit tests.
