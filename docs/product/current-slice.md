# Current Slice

The current slice is a stable planning worksheet on top of the committed InvenTree baseline, the material-planning engine, editable planning controls, and a focused cockpit usability layer.

## Planning Chain In Scope

`manual SO projection -> FG shortage netting -> BO schedule with capacity -> component demand -> component shortage -> PO recommendation -> supplier lead-time impact -> BO delay -> capacity recheck -> SO delay`

## Cockpit Surfaces In Scope

- `/cockpit` as the primary planning worksheet
- planning controls for:
  - scenario metadata
  - capacity
  - lead times
  - quantity rules
  - scenario save/load
- unified master timeline for `SO`, `BO`, `PO`, and `Warnings`
- selected item detail panel
- delay reason panel
- shortage summary with planning issues
- demand input table for committed vs projected SO demand
- finished-goods netting visibility
- BO recommendation table with material-feasibility state
- PO recommendation table with supplier timing reasons and quantity-rule transparency
- SO outcome table with propagated capacity/material reasons
- planning-state debug panel for intermediate engine states

## UI Rules

- the cockpit is editable only through scenario controls and demand projection input
- the master timeline is read-only and uses current planning outputs
- delay reason labels come from structured planner outputs
- one selected key drives timeline/table/panel highlighting
- baseline values and scenario overrides remain visibly distinct in controls

## Material Planning Assumptions

- Component demand is required at BO planned start.
- Component stock is pooled globally by part from normalized `quantityAvailable`.
- Committed inbound PO supply uses normalized PO line `requiredReceiptDate`.
- Supplier choice remains intentionally simple and explicit, not optimized.
- Missing BOM data, missing supplier mapping, and missing lead time remain visible as structured issues.
- Material-delayed BOs are rechecked against weekly capacity before final SO dates are reported.

## Still Intentionally Out Of Scope

- multi-level BOM recursion
- supplier optimization across multiple valid options
- substitute logic
- writeback to InvenTree
- advanced forecasting
- cost or cash optimization
- scenario compare UX
- editable gantt/schedule interactions
