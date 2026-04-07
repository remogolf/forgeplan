# Architecture Overview

ForgePlan3 is structured as a planning cockpit, not a passive reporting dashboard.

The intended product flow is explicit:

`SO demand -> FG shortage -> BO scheduling -> component demand -> PO scheduling -> feasibility correction -> adjusted BO dates -> adjusted SO dates`

## Layering

- `src/routes`
  - Route composition only.
  - Pages assemble components and future page-level data loading.
  - No planning logic.
- `src/lib/components`
  - Presentational shells and reusable panels.
  - No planning calculations.
- `src/lib/stores`
  - Shared UI and editing state only.
  - No hidden planning engine behavior.
- `src/lib/domain`
  - Stable product language and typed planning contracts.
  - The source of truth for domain concepts.
- `src/lib/services/planning`
  - Future planning pipeline stages.
  - Narrow, explicit modules that map to the business chain.
- `src/lib/services/inventree`
  - Future API integration boundary.
  - Raw endpoint access stays here, not in components or routes.
- `src/lib/types`
  - Shared cross-cutting types for IDs, dates, statuses, UI contracts, and API shapes.

## Why This Structure

- The core causality chain remains visible in the file tree.
- Future slices can be added without turning stores or pages into business-logic buckets.
- InvenTree integration can evolve independently from scenario planning logic.
- Historical actuals, committed plan, and scenario plan stay conceptually separate.

## Immediate Design Intent

The current repository is scaffold only. It creates durable boundaries for the first implementation slice without prematurely solving planning math or API concerns.
