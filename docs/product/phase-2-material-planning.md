# Phase 3 Material Planning

Phase 3 turns the planner from a top-level FG shortage tool into a material-constrained planning loop with supplier-timed material feasibility and BO-to-SO delay propagation.

## Implemented Chain

`SO demand -> FG shortage -> BO schedule -> component demand -> component shortage -> PO recommendation -> material delay -> BO delay -> SO delay`

## Implemented Rules

### BOM Explosion

- BOM demand is exploded from planned BO quantity.
- Demand date is the BO planned start date.
- Optional BOM lines are skipped.
- Missing BOMs are surfaced as explicit planning issues.

### Component Netting

- Opening stock uses normalized `quantityAvailable`.
- Committed inbound supply uses normalized PO line `requiredReceiptDate`.
- Netting is time-phased by scenario bucket and also tracked per exploded demand record.
- Late committed PO coverage is preserved as a different state from total shortage.

### PO Recommendation

- Recommendation quantity starts from component shortage.
- Existing simple quantity rules are applied if present.
- Supplier choice is intentionally simple:
  - default supplier part first
  - otherwise the only available supplier part
  - otherwise mark the recommendation ambiguous
- Missing supplier mapping and missing lead time are explicit reasons, not implicit defaults.
- If release would already need to be in the past, the recommendation is marked late and the projected receipt is moved out by lead time from the planning start date.

### Material Feasibility

- Material readiness is evaluated per BO from component coverage.
- If material is not ready by the capacity-planned BO start, BO start and finish are pushed right.
- Material-delayed BOs are rechecked against weekly capacity before final SO impact is computed.
- SO feasible date is then recalculated from the final adjusted FG supply timing.

## Known Limitations

- single-level BOM only
- no substitute logic
- no supplier optimization
- no split PO strategy
- no writeback to InvenTree
- no order-line-level purchase optimization

## MVP UI Exposure

The current MVP cockpit surfaces this phase through:

- FG netting
- component shortage summary
- BO recommendations with material-feasibility status
- PO recommendations with supplier timing reasons
- SO outcome with propagated delay reasons
- planning-state debug blocks for the intermediate engine states

## Why This Phase Matters

This phase creates the first honest planning loop where supplier timing can change manufacturing timing, and manufacturing timing can change customer timing.
