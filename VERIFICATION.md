# Butterfly release checks

## What was exercised

- TypeScript and eight Node tests cover monthly balance reconciliation, constrained search, paired simulations, table orientation and units, malformed data, decision parsing anonymous route denials and exclusion of user text from Gemini requests. A simulated overconfident model response was rejected.
- Google Cloud reported no billing account on the separate Gemini project. The API key restriction listed only the Generative Language API. A fictional prompt returned HTTP 200. The project owner received an explanation through the production Investigator on both Gemini releases. An early draft overstated stability. The final view labels generated commentary and shows calculated cash, net burn and runway separately. Direct assurances are filtered, but the model can still misstate causal assumptions. The secret stays on the server.
- The Firebase rules simulator ran 13 checks against both the candidate and the published Firestore rules. They cover two user IDs, anonymous requests, unverified emails, a password provider, attempts to read or create another user's workspace, collection listing, revision creation, a valid update and a stale write. All passed. The two identities were simulated. The live sign-in used only the owner account.
- Owner cloud save, restore, revision persistence and a private attachment round trip were verified on the earlier cloud deployment. The downloaded test file matched the synthetic source byte for byte. The archive remains owner-only. The new API checks reject signed-out analysis and attachment reads.
- Production browser tests used isolated Chrome profiles. The smoke test covers widths of 320, 390, 768, 1024 and 1440 pixels, including the simulator, uncertainty, reverse search, local MiniLM, CSV import and reload. The release suite exercises touch emulation at 360 and 768 pixels and desktop at 1440 pixels. It covers the interactive grid, multi-edit preview, transposed ledger and disabling Gemini for imported cases.
- Document checks cover a synthetic image, spreadsheet and PDF. A generated PDF with expenses before revenue and an extra staff column correctly yielded ₹144L of revenue and ₹240L of expenses. Inspect OCR output manually. The importer is designed for one twelve-month table. Irregular layouts or unsupported headings may require edits.
- Automated axe checks returned no WCAG A or AA findings on the tested comparison and sensitivity views. The production npm audit reported no known issues in runtime packages. Neither check is a complete security or accessibility assessment.

## Timing samples

Local Node benchmarks ran four warm-ups and forty measured iterations per case. Times exclude UI rendering, network and worker startup. Repeat with `npx --no-install tsx scripts/benchmark.ts`.

| Workload | Median | P95 |
| --- | ---: | ---: |
| One scenario | 0.01 ms | 0.02 ms |
| 132-cell sensitivity view | 0.18 ms | 0.71 ms |
| Reverse search | 2.37 ms | 3.73 ms |
| 1,000 paired trials | 6.81 ms | 9.13 ms |

An initial touch test timed out during a deployment switch. A full rerun with each step logged passed. The final run measured first contentful paint of 1.70 seconds on the phone profile, 0.80 seconds on tablet and 0.83 seconds on desktop. Initial transfer through simulator entry was approximately 432 kB on those profiles. MiniLM, OCR, PDF and other optional features load separately. These measurements are snapshots on one computer using Chrome with reduced motion. Physical Android, iOS and Safari devices, sustained traffic and exhaustion of free quotas were not tested.

## Operational limits

A browser profile retains local data even after sign-out. Use separate profiles on shared computers. A stale cloud revision must be reloaded before saving. Export local work first. Google can review unpaid Gemini inputs and outputs. Preset analysis uses only fictional NOVA settings and computed results. The opt-in conversation panel additionally sends typed fictional questions and recent replies. Generated commentary can be wrong. Use the calculation panel to check each outcome. Quotas can interrupt service. Keep Google billing disconnected and hosting on Hobby. The owner check, fixed request schema and per-instance cooldown limit Gemini use. There is no cross-instance rate limiter.

## Lab release

The production URL returned HTTP 200 on independent verification after a connection reset in the deployment CLI. TypeScript and all 15 tests passed. The additional tests exercise baseline parity, shock timing, cash conservation, repeatability, percentile order, comparative regret, extraction, proposals and branch ancestry.

All four browser suites passed on the published site. The new suite used 390 and 1440 pixel viewports, exercised JSON export and restore, monthly note extraction, branch creation, stress, review interface, assumption checks, dossier PDF generation and persistence. The document suite used TEST_PRIVATE_ARCHIVE=yes. The anonymous archive request returned 403 as expected.

The Firebase simulator passed all 22 checks on both candidate and published rules, including reviewer isolation, comment append and owner revocation. No real reviewer was invited. A two-person review, owner Gemini generation and authenticated attachment round trip were not repeated for this release. Earlier integration results are recorded above.

Remaining scope includes empirical calibration and validation on real business data, general causal discovery, unrestricted conversational analysis, simultaneous workspace editing, enterprise integrations and the full motion storyboard. The scenario results are conditional illustrations.

## Extended release

Vercel verified the production URL. TypeScript and 20 tests passed, including synthetic comparison groups, linear-series calibration, bounded correlation, matched seeds, availability shocks and non-dominated workforce choices. All 35 Firebase rule simulations passed before and after publication. The 13 new checks include access by the named editor, owner-only approval, stale edits, deletion and third-party denial. No second account was invited.

Production Chrome runs passed worlds, release, documents and smoke. The Lab test used 390px with reduced motion and 1440px with motion. It exercised on-device MiniLM matching, timeline rewind and focus, checkpoint creation, leaf removal with undo, operating plans, comparator input, the studio interface, export, restore, PDF and persistence. Synthetic rupee CSV input produced the expected lakh amounts in the local connector.

The extended release implements opt-in snapshot publication with real-time updates, local version history, an export adapter, a comparison-group estimator and optional native browser chat. These features do not establish real-world predictive validity. The software does not infer a causal graph, offer simultaneous keystroke merging, or connect directly to a specific ERP. Timeline inspection uses a focused SVG chart. Some motion uses SVG and CSS in place of the proposed 3D sequences. Physical-device testing, full visual parity with the storyboard, production multi-account interaction and real business validation remain open.
A fifth Chrome script exercised two synthetic File API refreshes, disconnect and browser language model detection. The isolated profile did not generate a native response. Generation on supported hardware remains unverified.


## Decision replay and conversational analysis

The replay draws twelve chapters from the active experiment, the reference ledger and the trial seed. It uses Canvas and perspective projection with the same 3D wing coordinates as the home view. The shock chapter adds a labelled temporary recession when the current policy has no shock. The replay is read-only. The desktop and reduced-motion phone tests render every chapter, check the canvas and dialog width, and exercise play, pause and Escape. A screenshot review led to clearer zero-line labels and improved contrast.

The 22-test run covers schema, explicit consent, follow-up history, rejection of imported records, rate limiting and response handling with a mocked provider. The public production checks exercise the opt-in interface and verify that changing to imported data hides it. The new conversational route has not been exercised with a real owner credential. Earlier live Gemini tests cover only the preset route. Google quota, availability and model safeguards still apply.


Final production checks passed for replay, release, worlds, local-tools, documents and smoke in isolated Chrome profiles. The on-device browser API was unavailable in the clean profile. A separate SmolLM2 download and CPU inference test generated a repetitive unsupported draft. The revised worker withheld the ambiguous test reply, and a unit test exercises repetition, new digits, incomplete sentences and a valid answer. These are text checks, not factual verification.

A second synthetic case exposed a role reversal in a generated answer. The model treated total receipts as year-end cash. The final implementation handles opening versus December balance comparisons in the simulator before invoking a model, and blocks digits and currency amounts in SmolLM2 drafts. The unit suite includes the erroneous sample. Qualitative commentary is experimental and may be wrong. The final text constraints were tested with fixture replies, without another download of the weights.
One production load encountered a 404 on a Next.js asset during the deployment change. A fresh-profile rerun passed on both 390px and 1366px, including the exact balance comparison query, automatic scene advance, keyboard scrub and Escape. The local-tools suite also passed.
Homepage butterfly fix · TypeScript and 22 tests passed. Production Chrome screenshots verified visible wings at 1440px during animation, pause and resume, and at 390px in the default still view. The WebGL canvas center matched the static figure within three pixels.

## Expanded Lab verification

Thirty tests and TypeScript passed. The ranking regression at ₹62L, fixed distributions, borrowing and repayment, collection lags, simultaneous disruptions, document evidence, prior JSON compatibility, three-way merge and audit consistency were exercised. The candidate and published Firebase rules passed 43 simulated checks, including viewer isolation and protection of historical payloads. Real multi-account testing has not been performed.

Production runs passed vision, worlds, release, replay, documents and smoke after a Lab load retry and dropdown selector correction. Vision exercised 360×800, 390×844, 768×1024, 1366×768, 1920×1080 and 2560×1440 in Chrome, with reduced motion. The homepage LCP samples ranged from 716 to 1104 ms and layout shift from 0.014 to 0.046. These observations on one host do not establish field performance. A single local Node sample took approximately 74 ms for 1000 paired trials and 65 ms for the Lab grid. Physical-device frame rates and full user-interaction latency remain unverified.

The 390 and 1366 tests additionally checked note extraction, proposal forking, layered disruptions, PDF generation, audit download and result replay. The optional document evidence panel extracts candidate events and displays supporting excerpts. It does not establish correctness of a source or identify causal effects. Collaboration uses published revisions, a local three-way merge and three recoverable prior payloads. The 3D explorer projects a perspective scene onto Canvas with unlimited panning and bounded zoom. Users can move timelines independently.

## Ledger and trade-off release

TypeScript and 34 tests passed. Production Chrome checks passed for frontier, worlds, vision, release, smoke, documents, local-tools, butterfly and replay. The archive check used TEST_PRIVATE_ARCHIVE=yes and confirmed anonymous HTTP 403. The saved-branch locator was narrowed to visible entries after the new comparison added a duplicate label. The new flow exercised 390 and 1440 pixel widths. Owner Gemini plan analysis returned a draft and chat identified historical −2 and selected 56 lakh. No real multi-user writes were performed. Browser-native model detection passed without native generation. Physical devices and external enterprise accounts were not tested.

## Document analysis release

36 tests and TypeScript passed. Live checks passed for document-chat, documents, release and smoke. The second worksheet test verified zero investigation requests before sending and consent reset on editing. Tested file imports in temporary Chrome profiles. In the signed-in session the file chooser timed out, so the CSV contents were entered into the same import panel. Gemini confirmed 144 lakh receipts, 108 expenses, 86 closing and January low 53 from opening 50. No private document was sent.
