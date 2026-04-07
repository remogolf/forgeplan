# ForgePlan3

ForgePlan3 is a SvelteKit + TypeScript internal planning cockpit scaffold for an SO / BO / PO dashboard that will sit on top of InvenTree.

This repository now contains:

- route composition
- domain contracts
- planning service boundaries
- a typed InvenTree read integration layer
- committed-data normalization and capability reporting
- shared state boundaries
- reusable placeholder components
- architecture and workflow docs

The planning backbone is explicit and must remain explicit:

`SO demand -> FG shortage -> BO scheduling -> component demand -> PO scheduling -> feasibility correction -> adjusted BO dates -> adjusted SO dates`

## Current State

This repository includes the committed-data foundation. It does not yet implement:

- forecasting or scenario planning logic
- BO / PO recommendation logic
- write-back to InvenTree
- polished dashboard visuals

## Project Structure

- `src/routes`: route shells and composition only
- `src/lib/domain`: stable planning, inventory, and order models
- `src/lib/services/planning`: planning engine stages and future slices
- `src/lib/services/inventree`: typed raw InvenTree API readers
- `src/lib/normalizers`: raw-to-domain adapters
- `src/lib/services/committed-data`: committed baseline loading and capability reporting
- `src/lib/stores`: thin shared UI/app state
- `src/lib/components`: reusable presentational shells
- `docs`: product, architecture, and workflow guidance
- `agent`: workflow notes for future coding agents
- `tests`: unit, component, and integration test responsibilities

## Commands

```sh
npm run dev
npm run check
npm run build
npm run preview
npm run test
```

## Key Rules

- Keep planning logic out of routes and Svelte components.
- Put business rules in `src/lib/domain` and `src/lib/services`.
- Keep InvenTree endpoint handling inside `src/lib/services/inventree`.
- Never use raw InvenTree payloads directly in routes, components, stores, or planning services.
- Keep the three data layers separate:
  - historical actuals
  - current committed plan
  - scenario plan
- Prefer narrow, explicit modules over generic “engine” abstractions.

## Docs To Start With

- `docs/architecture/overview.md`
- `docs/architecture/committed-data-layer.md`
- `docs/architecture/inventree-integration.md`
- `docs/architecture/data-layers.md`
- `docs/architecture/planning-engine.md`
- `docs/product/current-slice.md`
- `docs/product/data-capability-audit.md`
- `AGENTS.md`
