# Cockpit View Model

The cockpit now has a thin usability layer on top of the planning dashboard rows. It keeps the route simple while giving the UI one shared source for timeline items, selection state, dependency highlighting, and delay explanations.

## Purpose

The cockpit view-model layer converts current planning outputs into UI-facing shapes for:

- the unified master timeline
- BO / PO / SO tables
- shortage and issue summary rows
- selection detail facts
- delay reason explanations
- debug state snapshots

## Main Inputs

The cockpit usability model consumes:

- committed baseline already normalized from InvenTree
- scenario demand and planning-control inputs
- calculated planning outputs from the engine pipeline
- one explicit selected cockpit key from UI state

## Main Outputs

The combined dashboard and usability view models provide:

- timeline lanes for `SO`, `BO`, `PO`, and `Warnings`
- dated timeline items with stable entity keys
- a selection-derived highlight set
- a selected detail panel model
- a selected delay-reason panel model
- row models for BO, PO, SO, and shortage surfaces

## Timeline Model

The master timeline is view-model driven and read-only.

Lane structure:

- `SO`: original due date and feasible due date markers/bars
- `BO`: planned build windows after material/capacity correction
- `PO`: release-to-receipt recommendation windows
- `Warnings`: shortage and issue milestones

The timeline model uses real planner dates and does not recalculate schedule logic in the UI.

## Selection And Highlighting

Selection is application state, not component-local state.

- `selection.store.ts` holds one selected key
- the usability model resolves the reachable dependency chain from that key
- the timeline, shortage panel, tables, selection detail panel, and delay reason panel all consume the same highlight set

The highlight graph is built from existing traceability already exposed by the planning rows:

- `SO -> BO`
- `BO -> shortage`
- `BO -> PO recommendation`
- `shortage -> BO / SO / PO recommendation`
- `issue -> related BO / SO / PO / shortage`

## Boundary Rule

Planning logic stays in engine and service modules.

The cockpit view-model layer may rename, group, sort, or connect already-calculated relationships, but it must not invent new planning decisions inside Svelte components.
