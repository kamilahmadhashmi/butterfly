# Projection Studio

Open Lab, then Operations, then Projection studio. Capture the current Lab branch to replace the projection with its fiscal year-end closing position. The snapshot stays separate from the twelve-month simulator until you explicitly capture it again. Export JSON before replacing it if you want to retain the old version.

## Working with projections

Choose a starting month and a 1–60 month horizon. Edit a branch’s drivers and apply the changes. Fork at a selected month to retain the parent’s earlier history. Undo and redo operate during the current session. The branch selector compares closing cash with the baseline.

Software, Distribution and Services templates fill illustrative assumptions in the draft for review. Evidence notes record the source, confidence and rationale for five model relationships. Estimated and study labels require a source reference. These labels are user assessments and do not validate causality.

The quick search evaluates 99 staff and price combinations. Advanced search supports up to eight ranges with cash, revenue, debt and unmet-demand constraints. Exact search checks up to 4,096 combinations. Adaptive search samples larger grids with a budget of 512, 2,048 or 4,096 evaluations. Results can be forked for review. Search does not establish a global optimum.

## Model and exports

Amounts are in ₹ lakh. Demand grows monthly and is adjusted by seasonality and the assumed price response. Fulfilled volume is capped by product, procurement and delivery capacity. Added staff ramp in cohorts and incur payroll immediately. Earned revenue becomes cash after the selected collection delay. Existing and new debt carry interest and principal payments. The monthly table shows cash movements and limiting resources.

JSON preserves the inputs, evidence and branch ancestry for replay. CSV exports the selected branch’s monthly figures. The print view includes the inputs, monthly reconciliation and a SHA-256 fingerprint of the snapshot. A fingerprint detects changes to the exported inputs and does not certify their accuracy.

The model supports user-defined bounded relationship graphs and departments with shared resources. It uses illustrative defaults and does not infer causal effects from uploaded documents or guarantee forecast accuracy. Review estimates and opening balances before using results. See the [unified model guide](UNIFIED-MODEL-GUIDE.md) for details.
