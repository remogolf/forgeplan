# Material Planning

This document describes the implemented material-planning loop that sits on top of the committed InvenTree baseline and the scenario demand overlay.

## Scope

The active material-planning chain is:

`SO demand -> FG shortage -> BO schedule -> component demand -> component shortage -> PO recommendation -> supplier lead-time impact -> BO delay -> SO delay`

This is intentionally a narrow, explicit planning loop. It is not an optimizer.

## Inputs

Material planning consumes only normalized internal models:

- committed stock positions
- committed purchase orders and purchase-order lines
- committed BOM lines
- committed supplier parts
- normalized supplier lead-time records
- scenario demand inputs
- scenario quantity and policy rules

Raw InvenTree response shapes must not enter this layer.

## Pipeline

1. `demand-planner`
   - Builds the demand timeline from committed SO demand and manual scenario projection.

2. `fg-netting`
   - Nets FG stock and committed FG supply against demand.

3. `bo-scheduler`
   - Creates capacity-constrained BO recommendations from FG shortage.

4. `bom-explosion`
   - Explodes planned BO quantity into single-level component demand.
   - Component demand date = BO planned start date.
   - If planned start is missing, demand falls back to requested finish.
   - Missing BOM data is surfaced as a planning issue.

5. `component-netting`
   - Nets exploded demand against normalized component stock and committed inbound PO supply.
   - Stock is treated as globally pooled by part using normalized `quantityAvailable`.
   - Committed inbound PO supply is timed by normalized PO line `requiredReceiptDate`.

6. `po-scheduler`
   - Generates explicit PO recommendations for shortage buckets.
   - Uses a simple supplier choice rule:
     - use the part default supplier part if available
     - otherwise use the only supplier part if exactly one exists
     - otherwise mark the recommendation ambiguous
   - Uses normalized supplier lead time only when valid and unambiguous.
   - Distinguishes between:
     - `late-po-release` when the order would already need to have been released
     - `supplier-lead-time` when the projected receipt still misses the requirement date

7. `feasibility-pass`
   - Re-runs component coverage including planned PO recommendations.
   - Determines earliest material-ready date for each BO.
   - Pushes BO start and finish if material is not ready by the capacity-planned start.
   - Hands the material-adjusted BOs into `capacity-recheck`.

8. `capacity-recheck`
   - Reallocates material-delayed BOs against weekly manufacturing capacity.
   - Keeps the original capacity plan visible while updating the final planned dates.
   - Adds capacity delay when a material-driven shift lands in an already-consumed capacity bucket.

9. SO impact update
   - Recomputes SO feasible dates from the final adjusted BO completion dates.
   - Preserves supplier lead-time driven delay as a BO and SO root cause when applicable.

## Traceability

The loop preserves explicit references where practical:

- component demand references source BOs and related SOs
- component coverage references consumed supply and source BOs
- PO recommendations reference blocked BOs, affected SOs, and shortage buckets
- BO recommendations reference blocking component parts and linked PO recommendations
- SO impact lines reference blocking BOs, blocking parts, and linked PO recommendations

## Structured Delay Reasons

Core reason codes in this phase include:

- `bo-capacity-constraint`
- `component-shortage`
- `late-committed-po`
- `late-po-release`
- `material-arrival-delay`
- `missing-bom-data`
- `missing-supplier-part`
- `missing-supplier-lead-time`
- `supplier-lead-time`

UI explanations must come from these structured reasons and traceability links, not from invented component text.

## Known Limits

- single-level BOM only
- no substitute selection
- no supplier optimization across multiple valid suppliers
- no split PO recommendation strategy
- no writeback to InvenTree
