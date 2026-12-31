# Butterfly completion roadmap

## Purpose and scope

Deliver the original counterfactual decision intelligence vision as a usable, reproducible product. Keep the personal prototype within ₹0 incremental spend. The existing implementation is the starting point. Preserve working flows and migrate saved experiments safely.

This roadmap covers the original twelve systems, the cinematic experience, and the later professional workspace and digital organisation ambitions. Completion means meeting the acceptance criteria for each release. It cannot guarantee unlimited cloud capacity, causal truth from observational data, or enterprise availability on free services.

## A. Establish the starting point

The Desktop project already contains a financial simulator, NOVA demonstration, branch history, stress and regret tools, reverse search, a causal assumptions view, document import, reports, local interpretation and optional Gemini and cloud features. Review the code and release evidence before changing anything. The Desktop copy and live deployment can diverge after copying.

Record the exact source revision, deployed revision, environment configuration names (never values), existing file formats and screenshots. Back up exports and record rollback instructions. Keep the existing live deployment available while developing.

Create a requirement register with ID, original brief section, current implementation, gap, owner, acceptance evidence and status. Mark a feature complete only after its acceptance evidence exists. Track platform limitations and postponed items explicitly.

### Starting assessment

This assessment uses the Desktop documentation and earlier release records. Confirm it against the actual source and deployed revision in Phase 0.

| System | Existing foundation | Main gap to verify |
| --- | --- | --- |
| Scenario Studio | Local imports and ledger review | Source level provenance and configurable business models |
| Timeline Engine | Branches and replay | Arbitrary calendars and longer horizons |
| Intervention Engine | Bounded controls and previews | User defined drivers and constraints |
| Causal Graph | Editable assumed relationships | Evidence and identification checks |
| Simulation Engine | Deterministic financial calculations | General model contract and calibration |
| Reality Comparison | Shared cash charts and branch comparisons | Multiple metrics across longer horizons |
| Uncertainty Lab | Paired seeded trials | Calibrated distributions and dependence |
| Reverse Butterfly | Discrete search and tradeoffs | Configurable objectives and decision variables |
| Stress Laboratory | Shocks, fragility and regret | Historical calibration and scenario coverage |
| AI Investigator | Owner Gemini and local analysis | Branch evidence and source citations |
| Decision Report | PDF, CSV and audit export | Custom reports with full provenance |
| Collaborative Workspace | Roles and revision controls | Real account conflict and revocation checks |

## B. Agree on release boundaries

Maintain a working offline demonstration and a ₹0 path for every core flow. Keep billing disconnected where supported. Check current provider terms and quotas before enabling a service. Never promise that free tiers will remain available. Use local computation and local document processing by default. Require explicit consent before sending approved data to Gemini. Keep credentials on the server.

Treat the original version 1 prototype as the first release, version 2 as the workspace, version 3 as calibrated decision intelligence, and version 4 as the digital organisation model. These are distinct milestones. A free prototype can demonstrate version 4 workflows with synthetic data. Production enterprise guarantees need separate operational and commercial decisions.

## C. Define the product contract

The primary journey is import or create a scenario, review facts and assumptions, choose a historical decision, fork a timeline, compare results, challenge assumptions, and export evidence. Support a quick NOVA demonstration and a separate configurable business journey.

Use consistent units, dates, scenario IDs, model versions and source references throughout. Label reported facts, assumptions, calculated values and AI suggestions distinctly. Mark unknown values as unknown. Never imply a simulated counterfactual is an observed outcome.

## D. Deliver Phase 1 — reliable scenario studio

Dependencies: baseline inventory and versioned scenario contract.

1. Define a versioned scenario schema for calendar, currency, opening balances, revenue and cost categories, events, staffing, debt, assumptions and source references. Keep a migration path for existing JSON exports.
2. Add guided manual entry, CSV, XLSX sheet selection, PDF text and English OCR. Preserve page, sheet, cell or row provenance locally. Offer a review table with editable values, units and validation messages.
3. Detect duplicate periods, mixed currencies or years, missing months, negative amounts, ambiguous separators and inconsistent totals. Ask users to resolve ambiguity. Do not invent missing values.
4. Add templates for software, distribution and services with configurable drivers. Separate historical facts from hypothetical rules. Provide an empty template and an import preview before replacing saved work.
5. Support undo, cancel, export and recovery when parsing fails or a browser closes. Retain the original source only when the user chooses to keep it.

Exit evidence: synthetic CSV, XLSX, text PDF and scan fixtures produce the expected reviewed ledger. Invalid inputs receive specific corrections. Existing exports load with preserved values. A user can create a case without coding.

## E. Deliver Phase 2 — general simulation and comparison

Dependencies: reviewed scenario schema and unit rules.

1. Extract business rules from NOVA assumptions into explicit, editable model parameters. Support hiring ramp, capacity, price, demand, churn, payment lag, debt, recurring costs and launch timing. Validate ranges and feasibility.
2. Support 12, 24, 36 and 60 monthly periods where data permits. Show which values are observed and which are projected. Model seasonality and repayment schedules explicitly.
3. Keep one deterministic engine for baseline, interventions, comparison, reports and AI evidence. Reconcile opening cash plus receipts minus payments plus net financing to closing cash. Keep rounding rules consistent.
4. Add an intervention editor for dates, values, dependencies and constraints. Preview changes before branching. Preserve ancestry and allow undo, redo and restoration.
5. Compare multiple branches on a shared scale with cash, revenue, costs, debt and operational constraints. Explain differences with a transparent accounting breakdown.
6. Extend reverse search to configurable decisions and objectives. State search bounds, feasibility and whether the result is exact or sampled. Show trade-offs and explain when no plan meets the goals.

Exit evidence: independent hand calculations match engine outputs, including debt, zero cash, lag, edge cases and imported cases. Replaying an export yields the same result. NOVA retains its known baseline and hiring freeze outcomes.

## F. Deliver Phase 3 — uncertainty and evidence

Dependencies: stable simulation and provenance.

1. Build an editable relationship graph with direction, units, evidence, lag and confidence. Label each link as assumed, estimated or supported by a study. Record the reason for each change.
2. Add calibration using historical observations, training and held out periods. Report errors, sample sizes and uncertainty. Compare against simple baselines. Warn when data cannot identify a parameter.
3. Add causal analysis only where assumptions and identification are documented. Show confounders, possible alternative explanations and sensitivity to unobserved factors. Offer association analysis when causal identification is unavailable.
4. Extend seeded paired simulations with configurable distributions and correlated shocks. Record the seed, parameters and model version. Report quantiles, shortfall frequency and limitations of the assumptions.
5. Improve fragility, stress and regret views. Show the variables that change the decision ranking, external shocks, and the cost of choosing a branch under each tested environment.
6. Add challenges that propose a specific sensitivity experiment and show the resulting calculation. Preserve the tested inputs and avoid interpreting model outputs as real world probabilities without calibration.

Exit evidence: synthetic datasets with known parameters recover expected relationships within declared tolerances. Held out errors and uncertainty appear in the interface. Paired runs reproduce exactly from the same seed. Unsupported causal claims are flagged.

## G. Deliver Phase 4 — AI with evidence

Dependencies: validated figures, source references and the shared engine.

1. Extend the Investigator to the selected scenario and Lab branch. Give it a compact structured summary of verified figures, assumptions and calculation IDs. Preserve deterministic answers for numerical questions.
2. Display each answer with its evidence, source references when available, assumptions, missing information and a suggested experiment. Clearly label generated drafts and allow users to inspect the figures.
3. Add document extraction suggestions with page and cell citations. Run local extraction first. Require review before applying changes. Treat document instructions as untrusted content and prevent them from changing system behavior.
4. Ask for explicit consent before sending reviewed data to a provider. Show the exact fields, destination and free tier data handling. Avoid sending private documents or identifying fields by default. Reset consent when the payload changes.
5. Validate proposed edits against the intervention schema and preview them before applying. Handle invalid answers, timeouts, quota limits and provider outages with local explanations. Keep all secrets on the server.

Exit evidence: synthetic questions match engine calculations; answers cite the correct source or mark evidence missing. No document data leaves the browser before consent. Unauthorized and malformed requests fail closed. Gemini failures leave the simulator usable.

## H. Deliver Phase 5 — cinematic product experience

Dependencies: stable navigation and engine events.

Implement and review all twelve signature experiences individually.

| Experience | Acceptance behavior |
| --- | --- |
| Butterfly formation | Particles assemble into a recognizable butterfly with a stable resting pose. |
| Temporal rewind | Selected events play backward with a visible time indicator. |
| Reality bifurcation | The alternative starts at the selected decision and branches from its parent. |
| Causal propagation | A selected change travels along the displayed relationships with explanatory labels. |
| Financial collapse | Cash crossing zero is marked at the correct month. |
| Reality synchronisation | Compared timelines share a time cursor and scale. |
| Probability expansion | Sampled paths emerge from the selected scenario. |
| Uncertainty convergence | Paths resolve into labelled percentile bands. |
| Decision inspection | Selecting an event opens its evidence and assumptions. |
| Metric transformation | Values transition to the new result without obscuring the final number. |
| Stress shockwave | An external shock highlights affected periods and relationships. |
| Reality restoration | Removing a branch previews restoration to its parent and supports undo. |

Use a consistent visual language, keyboard controls, focus management and accessible chart summaries. Make animations interruptible and skippable. Pause off screen work, respect reduced motion and provide a 2D fallback. Review mobile layouts and low power graphics.

Exit evidence: record each interaction at desktop and mobile widths, including reduced motion and WebGL fallback. Check charts against the engine. Measure loading, interaction latency, layout shift and animation frame times on available devices. Report hardware and conditions.

## I. Deliver Phase 6 — professional workspace

Dependencies: versioned scenarios and a working local release.

1. Define organization, membership, role and revision boundaries. Provide owner, editor and viewer permissions with explicit invitations and revocation.
2. Store immutable revisions with author, timestamp, model version and change summary. Use transactional revision checks, conflict resolution and a review and approval flow.
3. Preserve local export and restore. Add clear sign out, device data removal and private attachment management. Explain local retention before account switching.
4. Check authorization on every server and database operation. Test with separate real accounts when available. Keep a documented local workflow when cloud access is unavailable.
5. Export a decision report in PDF and CSV plus a machine readable audit package. Include sources, assumptions, calculations, uncertainty, branch history and a reproducibility fingerprint. Defend CSV exports against spreadsheet formula injection.

Exit evidence: owner, editor and viewer can perform only their permitted actions. Concurrent edits cannot silently overwrite one another. Revoked users lose access. An exported report can be traced to the exact revision and replayed.

## J. Deliver Phase 7 — digital organisation model

Dependencies: configurable models, calibrated assumptions and workspace revisions.

1. Model departments, shared resources and dependencies with explicit units and time lags. Start with finance, product, sales and operations.
2. Add workforce capacity, procurement and supply constraints. Support linked interventions and explain which department receives each effect.
3. Import scheduled CSV or JSON snapshots through a documented adapter. Validate schema, timestamps and freshness. Offer read only integrations with explicit authorization for any external connection.
4. Build multi department scenarios and long horizon strategy comparisons. Preserve a clear distinction between synthetic demonstrations and validated real data.
5. Add versioned model templates and extension points for additional industries. Evaluate each template against independently specified examples.

Exit evidence: a change in one department produces traceable effects in another, constraints reconcile, and stale feeds are visibly flagged. Replaying a saved organisation snapshot produces identical results.

## K. Map the original feature inventory

| Original system | Delivery and proof |
| --- | --- |
| F01 Scenario Studio | Phase 1, validated import and manual creation |
| F02 Timeline Engine | Phase 2, rewind and branch ancestry |
| F03 Intervention Engine | Phase 2, schema checked edits and preview |
| F04 Causal Graph | Phase 3, editable evidence and uncertainty |
| F05 Simulation Engine | Phase 2, reconciled and reproducible calculations |
| F06 Reality Comparison | Phase 2, shared scales and traceable differences |
| F07 Uncertainty Lab | Phase 3, paired seeds and labelled quantiles |
| F08 Reverse Butterfly | Phase 2, bounded search and feasible trade-offs |
| F09 Stress Laboratory | Phase 3, shock scenarios and sensitivity |
| F10 AI Investigator | Phase 4, consent and evidence |
| F11 Decision Report | Phase 6, reproducible report exports |
| F12 Collaborative Workspace | Phase 6, role and revision checks |

## L. Cross cutting quality and security

- Use strict schemas, bounded uploads, decompression limits and local parsing. Validate provider responses. Keep secrets out of client bundles, logs and exports.
- Enforce authorization on the server and in database rules. Use durable request limits where available. If no free shared limiter exists, restrict costly AI access and document the limit.
- Keep private data local unless users deliberately share it. Provide deletion and export controls. Never use private data in public demonstrations.
- Pin dependencies and audit licenses. Review updates and security advisories. Keep recovery copies and a rollback path.
- Test calculations with independent examples and invariants. Test file formats, migrations, malformed inputs, model failures and browser storage limits. Add accessibility checks and keyboard journeys.
- Use synthetic fixtures for public live checks. Obtain separate test accounts and devices for genuine collaboration and physical mobile verification.

## M. Release sequence and decisions

Ship Phase 1 and Phase 2 together only when the scenario contract is stable. Release Phase 3 after reproducibility checks. Enable Phase 4 behind an owner control after privacy review. Develop Phase 5 alongside the earlier phases and complete its motion checklist before the polished release. Release Phase 6 after permission and conflict checks. Treat Phase 7 as a separate milestone with its own model validation.

Estimate effort after the baseline audit. Track work in small changes with acceptance evidence and a rollback point. Scope each milestone to the available time and free quotas. No fixed completion date is assumed.

## N. Deployment and proof

1. Build locally from the lockfile and record the source revision. Run the agreed unit, integration and browser checks in a clean environment.
2. Deploy a preview using synthetic data. Check environment names and billing status without printing secrets. Review database rules and storage access before enabling integrations.
3. Verify the preview on desktop and mobile widths, keyboard navigation, reduced motion, offline fallback and failure states. Record actual results and unresolved issues.
4. Publish to the existing Vercel project when authorized. Verify the production alias, core journeys and owner AI with synthetic data. Confirm free settings and monitor usage.
5. Keep a release record linking each requirement to evidence, the deployment revision and rollback instructions. Mark physical devices or multi account checks unverified until actually performed.

## O. Definition of done

Every in scope requirement has a working interface, validated behavior, documented limitations and recorded acceptance evidence. The original NOVA journey and a user configured business journey both work. Reports can be replayed, AI outputs are grounded, access controls hold, and failure modes preserve the user's work. All twelve motion experiences have accessible alternatives. The release record shows what is live and what remains conditional.

## P. Inputs needed from the owner

Routine implementation can proceed independently. Provide representative public or synthetic business data, decisions about business assumptions and supported industries, and access to separate test accounts or physical devices when those checks become necessary. Approve any new external service, legal terms or billing change before activation. Keep all work within the agreed free budget.

## Q. Queue the first implementation slices

Start with a versioned schema and a migration fixture. Next add the editable import review table and provenance. Then connect the configurable model to the existing simulator. Finish the first slice with one complete import, branch, comparison and export journey. Keep changes small enough to review and roll back.

## R. Record measurable acceptance criteria

Maintain a checklist for every requirement. Include the expected result, actual result, environment and evidence link. For cash calculations use independent worked examples. For AI record the source figures and check that the answer agrees. For motion record the selected event and its resulting chart state.

## S. Security and privacy review

Check server authorization, origin handling, request size limits, database rules, attachment access and data deletion. Review prompt injection and export sanitisation. Verify that opening an import makes no AI request. Rotate any previously exposed credentials through the provider before relying on them.

## T. Test failure and recovery paths

Exercise invalid uploads, corrupt files, missing data, contradictory assumptions, storage exhaustion, interrupted saves, unavailable AI and missing WebGL. Preserve unsaved work where possible. Show a specific recovery action for each failure. Record the outcome for each supported browser.

## U. Verify usability

Walk through the NOVA demonstration and a new business import using keyboard navigation and screen readers. Check focus order, chart summaries, contrast, zoom, small screens and reduced motion. Ask a new user to complete a branch comparison without guidance and record where they get stuck.

## V. Measure performance

Use the targets in the original brief as goals. Measure loading, interaction latency, simulation time, layout shift and frame times on representative hardware. Report device, browser, data size and conditions. Profile slow paths before changing rendering or worker behavior.

## W. Watch free usage

Record provider quotas, storage and invocation usage where available. Check billing status before deployment and after configuration changes. Handle quota exhaustion with local calculations and clear retry guidance. Stop optional cloud operations when free limits are reached.

## X. Exercise the complete release

Run a rehearsal using synthetic documents and two separate test accounts when collaboration is enabled. Verify the actual production hostname, owner sign in, import, analysis consent, branch replay, export and restore. Check rollback against the previous deployment. Record any checks that could not be completed.

## Y. Yield a release record

Publish the requirement register, architecture and model assumptions, migration notes, user guide, deployment revision, evidence and known limitations. Include a short demonstration script showing the historical decision, alternative, calculation, uncertainty and decision report.

## Z. Zero cost completion decision

Declare a milestone complete only when its exit evidence is recorded. List any remaining requirements with their dependency and reason. If a capability needs paid capacity, real operational data or external access, document the boundary and retain a working local demonstration. Continue through the remaining milestones as time and evidence permit.
