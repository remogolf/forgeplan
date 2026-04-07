# Assumption Visibility

A core pillar of ForgePlan's trust model is the explicit visibility of planning assumptions.

## What is an Assumption?

An assumption is any input to the planning engine that isn't a hard commitment (like an open Sales Order). This includes:

- **Capacity:** How many units can be built per week.
- **Lead Times:** How long a build or purchase takes.
- **Quantity Rules:** MOQs, lot sizes, and multiples.

## Baseline vs. Override

Assumptions have two layers:

1.  **Baseline:** Values derived directly from InvenTree data (e.g., a part's `default_lead_time`).
2.  **Override:** Manual adjustments made within a specific planning scenario.

## Visibility Model

The `AssumptionSummaryViewModel` in `assumptions.ts` is responsible for comparing these two layers.

- **`isOverride`:** Set to `true` when the current value differs from the baseline.
- **`isMissing`:** Set to `true` when a required value is null in both layers.

## Presentation

The `AssumptionSummaryPanel.svelte` component presents this model as a structured table. It uses color coding (`warning` for overrides, `danger` for missing data) to ensure the user can quickly identify why a plan might be behaving a certain way.
