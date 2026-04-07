# Folder Structure

## `src/routes`

- `+layout.svelte`
  - Shared shell and navigation composition.
- `+page.svelte`
  - Purpose and scaffold orientation.
- `cockpit/`
  - One-page planning cockpit shell.
- `demand/`
  - Scenario demand editing shell.
- `builds/`
  - BO planning shell.
- `purchasing/`
  - PO planning shell.
- `settings/`
  - Configuration and integration shell.

## `src/lib/domain`

- `planning/`
  - Scenario, demand timeline, FG plan, BO plan, component plan, PO plan, SO impact, timeline.
- `inventory/`
  - Part, BOM, stock.
- `orders/`
  - Sales order, build order, purchase order.

## `src/lib/services`

- `planning/`
  - Stage-specific planning services. Keep them narrow and explicit.
- `inventree/`
  - External system access and response mapping boundary.

## `src/lib/stores`

- `app.store.ts`
  - App-level UI shell state.
- `scenario.store.ts`
  - Selected scenario and projection edit state.
- `cockpit.store.ts`
  - Cockpit view preferences only.
- `selection.store.ts`
  - Cross-page selection state.
- `filters.store.ts`
  - Shared view filters.

## `src/lib/components`

- `layout/`, `navigation/`
  - App shell scaffolding.
- `common/`
  - Reusable wrappers such as cards and empty states.
- `cockpit/`, `demand/`, `timeline/`, `bo/`, `po/`, `so/`
  - Domain-oriented presentational shells.

## Supporting Folders

- `src/lib/config`
  - App-level metadata and feature flags.
- `src/lib/mock`
  - Single minimal baseline seed.
- `src/lib/utils`
  - Generic helpers only, not planning rules.
- `tests`
  - Unit, component, and integration responsibilities.
- `docs`
  - Product, architecture, and workflow guidance.
- `agent`
  - Workflow notes for future coding agents.
