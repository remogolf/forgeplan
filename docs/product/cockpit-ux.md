# Cockpit UX

The cockpit is a dense operational worksheet with one shared inspection model.

## Questions The Cockpit Should Answer

- what is happening over time?
- what depends on what?
- what is delayed or blocked?
- why is it delayed?
- what else is affected when I inspect one item?

## Current Layout Model

The cockpit reads top-to-bottom:

1. worksheet header
2. unified master timeline
3. selected item panel
4. delay reason panel
5. planning controls
6. shortage summary
7. demand
8. FG netting
9. BO recommendations
10. PO recommendations
11. SO outcome
12. debug panel

## Timeline Rules

The timeline is read-only and lane-based.

- `SO` lane shows requested and feasible delivery timing
- `BO` lane shows planned build windows
- `PO` lane shows release and projected receipt windows
- `Warnings` lane shows component shortages and planning issues

The timeline uses real planning outputs and highlights the selected dependency chain instead of trying to behave like an editable scheduling gantt.

## Selection Behavior

One selected key drives the whole cockpit.

- selecting a timeline item, shortage row, BO, PO, or SO row toggles that key
- the cockpit resolves the reachable dependency chain from that item
- all related rows/items are highlighted consistently
- the selected detail panel and delay reason panel update from the same structured model
- changing the focus finished good resets selection

## Delay Explanation Rules

The cockpit only shows structured reasons already produced by the planner, including:

- `bo-capacity-constraint`
- `component-shortage`
- `late-committed-po`
- `late-po-release`
- `missing-bom-data`
- `missing-supplier-part`
- `missing-supplier-lead-time`
- `material-arrival-delay`

The UI may group and phrase those reasons more clearly, but it must not invent causal explanations that are not backed by the planning outputs.

## Known Limitations

- the master timeline is read-only
- dependency highlighting is relationship-driven, not a drawn connector graph
- tables remain the primary dense data surface
- secondary routes remain thin reference pages
