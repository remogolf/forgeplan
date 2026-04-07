# Planning Engine

The planning engine now supports the first material-constrained loop. It still remains deliberately explicit and narrow.

## Active Pipeline

1. `demand-planner`
   - Combines committed SO demand with manual scenario projection buckets.
   - Output: `DemandTimeline[]`

2. `fg-netting`
   - Nets FG opening stock and committed BO supply against total demand.
   - Output: `FGPlan[]`

3. `bo-scheduler`
   - Converts FG shortage into BO recommendations under fixed weekly capacity.
   - Output: capacity-scheduled `BOPlan[]`

4. `bom-explosion`
   - Explodes each planned BO into single-level component demand records.
   - Component demand is required at BO planned start.
   - Missing BOMs are surfaced as explicit planning issues.

5. `component-netting`
   - Nets exploded component demand against available stock and committed inbound PO supply.
   - Produces both bucket-level component plans and per-demand coverage results.
   - A demand can be:
     - covered on time
     - covered late
     - still short

6. `po-scheduler`
   - Builds PO recommendations for component shortages.
   - Uses a simple supplier selection rule:
     - use the part default supplier part if present
     - otherwise use the only supplier part if exactly one exists
     - otherwise stop and mark the recommendation ambiguous
   - Uses supplier lead time when valid.
   - Uses normalized PO line `requiredReceiptDate` as the committed inbound receipt date field.
   - Uses scenario quantity rules if present.
   - Preserves both operational and causal timing signals:
     - `late-po-release` when the release would already need to be in the past
     - `supplier-lead-time` when the projected receipt still lands after the required date

7. `feasibility-pass`
   - Re-runs component coverage including recommended POs.
   - Computes earliest material-ready date per BO.
   - Pushes BO start/finish right if material arrives after the capacity-planned start.
   - Hands material-adjusted BOs into `capacity-recheck`.

8. `capacity-recheck`
   - Reallocates material-delayed BOs against weekly manufacturing capacity.
   - Preserves the original capacity-planned window and updates the final planned window.
   - Adds `bo-capacity-constraint` when the material-driven shift collides with later capacity.

9. SO impact update
   - Recomputes SO feasible dates from the final adjusted BO completion.
   - Preserves blocking part IDs and linked PO recommendation IDs for traceability.
   - Carries supplier timing root causes into BO and SO delay reasons when they are the actual blocker.

## Current Assumptions

- BOM explosion is single-level only in this phase.
- Optional BOM lines are ignored.
- Component demand date = BO planned start date, falling back to requested finish if no start exists.
- Stock is treated as globally available from normalized `quantityAvailable`.
- Committed PO supply is timed by normalized `requiredReceiptDate`.
- Supplier lead time comes from normalized supplier-part lead-time records only when valid and not ambiguous.
- If a PO release date is already before the scenario horizon start and past-due releases are disabled, projected receipt becomes `scenario.horizon.startDate + leadTimeDays`.
- Material-delayed BOs are rechecked against weekly capacity before SO impact is finalized.

## Reason Propagation

The active delay reasons that matter in this phase are:

- `bo-capacity-constraint`
- `component-shortage`
- `late-committed-po`
- `late-po-release`
- `missing-bom-data`
- `missing-supplier-part`
- `missing-supplier-lead-time`
- `material-arrival-delay`

These reasons are propagated through BO recommendations and then into SO impact items.

## Causality

- A supplier lead time changes the projected PO receipt date.
- The projected PO receipt date changes component material readiness.
- Material readiness can push BO start and therefore BO finish.
- A material-driven BO shift can consume later weekly capacity and push other BO completion further right.
- BO finish changes the feasible supply date used for SO impact.

## Boundary Rules

- Every stage has typed input and output contracts.
- Every stage remains individually testable.
- No stage reaches into route state or Svelte component internals.
- No stage hides cross-stage behavior in stores.
- Raw InvenTree response shapes must never enter planning-stage inputs.

## Still Intentionally Out Of Scope

- multi-level manufacturing recursion
- supplier optimization
- substitute selection
- safety-stock policy
- cost optimization
- writeback to InvenTree
