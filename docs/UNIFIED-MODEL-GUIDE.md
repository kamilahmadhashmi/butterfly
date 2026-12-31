# Unified model and quality checks

## Fiscal periods and timeline

Import a ledger and choose its fiscal start month. The year is the calendar year in which the fiscal period starts. Monthly figures are stored in fiscal order. Dated imports spanning two calendar years are checked against the selected fiscal year. Existing files without a fiscal start retain January as the default.

In Lab → Operations, open Projection studio → Unified historical and projected timeline. Both periods use the same monthly cash settlement runner. The Lab adapter preserves the original decision rules and historical reference results. The forecast supports 1–60 months and starts from a captured Lab closing position. If a snapshot is edited or its start date is moved, the timeline displays the opening adjustment or date gap. Capture the current Lab branch to refresh it explicitly.

## Relationships and departments

Custom relationship graphs accept bounded weighted inputs from original branch drivers, the month index, previous closing balances and other graph nodes. Cycles, duplicate output drivers and unknown sources are rejected. At the first month, previous cash and debt use opening balances, previous earned uses starting demand and previous receipts is zero. Output drivers are clamped to their allowed ranges. The monthly calculation table shows node values.

The graph describes assumed relationships. Its values do not establish causal identification. It applies to all branches in the snapshot. Use evidence notes to record sources and confidence.

The department model allocates demand across up to 24 departments using up to 16 shared resources. Proportional allocation scales capped requests together when resources constrain them. Priority allocation fills departments in the displayed order. Fair share increases satisfied demand fractions together and redistributes capacity after departments reach their caps or exhaust a resource. Department costs are added to branch fixed costs. Monthly tables show demand, fulfillment and resource use. Units must be consistent with the reference-price volume and the resource usage entered.

Relationship sensitivity recalculates a selected branch after increasing and decreasing one input weight. The change is based on the larger of one and the absolute weight, and weights remain within the allowed bounds. Results describe sensitivity to assumptions, not causal evidence. Graphs support up to 32 nodes with 12 inputs per node.

## Search

Advanced multi-variable optimization supports up to eight ranges. Exact grid search evaluates every combination up to 4,096. Adaptive sampling uses deterministic low-discrepancy samples and coordinate refinement within a budget of 512, 2,048 or 4,096 evaluations. It does not guarantee the global best. Choose constraints on cash, revenue, debt and unmet demand. Search runs in a cancellable browser worker. A graph output can override a searched driver, so review the graph before interpreting results.

## Documents and accessibility

PDFs can be read in ranges of up to twenty pages, retaining original page numbers. Enhanced OCR supports rotation and contrast adjustment. Reading can be cancelled. The source selector suggests complete monthly tables and lets you isolate source lines with a separate header. Numbered source lines and original page references remain available. Extracted figures still require review. The importer accepts one aligned revenue and expense series. Missing revenue or expenses must be supplied from a verified source.

Browser checks cover keyboard navigation, dialog dismissal, disclosure controls, accessible names and automated WCAG checks. Screen-reader speech and physical-device performance require a human listening and device session for final acceptance.

The real scan rehearsal used page 52 of the [public expenditure statement](https://cdn.s3waas.gov.in/s3df7f28ac89ca37bf1abd2f6c184fe1cf/uploads/2026/12/17969929136420.pdf). OCR returned text and the importer did not infer missing revenue. The public source is not bundled with the project.
