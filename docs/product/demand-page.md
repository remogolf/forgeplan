# Demand Page

The Demand page is the dedicated route for defining and inspecting the demand curve that drives the rest of planning.

## What The Page Shows

- committed SO demand from the normalized InvenTree baseline
- projected weekly demand from the current scenario
- combined total demand per week
- manual override visibility for projected demand buckets
- freshness and scenario-state context

## Committed vs Projected vs Total

- committed demand is read-only and sourced from open sales-order lines in the current committed baseline
- projected demand is editable and stored in scenario state
- total demand is the weekly sum of committed plus projected demand

The page keeps these layers visible separately so the user can see exactly what is real demand versus what is assumed demand.

## Editing Behavior

- projected demand is editable by weekly bucket
- edits update the current scenario draft immediately
- dirty state is driven by the existing scenario store
- each overridden bucket can be reset to its baseline projected value
- committed demand is never editable on this page

## What The Page Does Not Yet Do

- no forecasting models
- no automatic anomaly explanation beyond simple deterministic insights
- no scenario comparison workflow
- no direct downstream BO / PO editing
