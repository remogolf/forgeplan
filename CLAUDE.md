# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```sh
npm run dev           # Vite dev server
npm run check         # svelte-kit sync + svelte-check type checking
npm run build         # SvelteKit production build
npm run test          # Run all tests once (vitest)
npm run test:watch    # Run tests in watch mode
```

Run a single test file:
```sh
npx vitest run tests/unit/services/po-scheduler.test.ts
```

## Architecture

ForgePlan3 is a SvelteKit + TypeScript planning cockpit that sits on top of InvenTree (open-source inventory management). It is a planning tool, not a reporting dashboard.

**Planning backbone — this chain must stay explicit and traceable:**
```
SO demand → FG shortage → BO scheduling → component demand → PO scheduling → feasibility correction → adjusted BO dates → adjusted SO dates
```

### Three Data Layers (never blur)

| Layer | Contents | Rule |
|---|---|---|
| Historical actuals | Completed/received/shipped orders, stock history | Immutable; never overwrite with scenario assumptions |
| Current committed plan | Open SOs/BOs/POs, current stock in InvenTree | Distinct input layer; never silently mutate dates |
| Scenario plan | Projected demand, recommended BOs/POs, adjusted SO dates | Explicit in names and types; never merge into committed structures without a deliberate translation step |

### Layer Responsibilities

- `src/routes` — Page composition only. No planning logic, no direct API calls.
- `src/lib/components` — Presentational shells. No planning calculations.
- `src/lib/stores` — Thin UI/app state only. No hidden planning engine behavior.
- `src/lib/domain` — Stable domain contracts and types, organized under `inventory/`, `orders/`, `planning/`, `suppliers/`. Source of truth for domain concepts.
- `src/lib/planning/engine/` — Core planning pipeline orchestration (`pipeline.ts`) and stage modules. The canonical pipeline entry point.
- `src/lib/services/planning/` — Supporting planning service modules (view builders, workspace loaders, schedule overrides).
- `src/lib/services/inventree/` — Raw InvenTree API boundary only. Never access endpoints from routes or components. Use `docs/InvenTree API.yaml` as the schema reference.
- `src/lib/services/committed-data/` — Baseline loading, cockpit building, and sync status tracking.
- `src/lib/services/scenarios/` — Scenario control assumptions and persistence. Never stores calculated outputs as authoritative state.
- `src/lib/normalizers/` — Raw InvenTree payload → domain model adapters.
- `src/lib/types/` — Cross-cutting types: `api.ts`, `common.ts`, `inventree.ts`, `ui.ts`. Key primitives: `EntityId`, `ISODateString`, `PlanningLayer`, `DelayReasonCode`, `FeasibilityStatus`, `SourceTrace`.

### Planning Pipeline (`src/lib/planning/engine/`)

The pipeline entry point is `pipeline.ts`. Stages in order:

1. `demand-planner` — SO demand + scenario projections → `DemandTimeline[]`
2. `fg-netting` — Net FG stock and BO supply against demand → `FGPlan[]`
3. `bo-scheduler` — FG shortage → capacity-scheduled `BOPlan[]`
4. `bom-explosion` — BOs → single-level `ComponentDemand[]`
5. `component-netting` — Component demand vs. stock + inbound POs → `ComponentPlan[]`
6. `po-scheduler` — Component shortages → `POPlan[]` with supplier lead time logic
7. `feasibility-pass` — Include recommended POs, compute earliest material-ready date per BO
8. `capacity-recheck` — Reallocate material-delayed BOs against weekly capacity
9. SO impact update — Final adjusted SO dates with blocking reasons and PO links

Active delay reason codes: `bo-capacity-constraint`, `component-shortage`, `late-committed-po`, `late-po-release`, `missing-bom-data`, `missing-supplier-part`, `missing-supplier-lead-time`, `material-arrival-delay`.

### InvenTree Integration Pattern

Every new InvenTree endpoint must follow: **reader** (`services/inventree/`) → **normalizer** (`normalizers/`) → **committed/service consumer**. Raw InvenTree response shapes must never appear outside these two directories.

### Testing

- `tests/unit/normalizers/` — Normalizer transforms using fixtures.
- `tests/unit/planning/` — Pipeline orchestration and viewmodel tests.
- `tests/unit/services/` — Individual planning stage and service tests.
- `tests/unit/stores/` — Store behavior tests.
- `tests/unit/viewmodels/` — ViewModel construction tests.
- `tests/component/` — Reusable UI panels.
- `tests/integration/` — Vertical slices: domain → service → route.
- `tests/fixtures/` — InvenTree snapshots for reproducible tests. Use for normalizer and committed-data aggregation tests.

## Key Rules

- Keep planning logic out of routes and Svelte components.
- Business rules belong in `src/lib/domain` and `src/lib/services`.
- InvenTree endpoint handling stays inside `src/lib/services/inventree`.
- Never pass raw InvenTree payloads into domain types, stores, or planning services — always normalize first.
- Every planning stage has typed input/output contracts and must be individually testable.
- Delay reasons and statuses must be typed, not implied by UI text.
- Missing BOM data, missing supplier mapping, and missing lead-time data must stay explicit in service outputs — do not swallow them silently.
- Sync/freshness metadata must remain explicit and separate from scenario persistence metadata.
- When a change touches multiple planning stages, document the handoff between them.
- Extend existing domain contracts before inventing parallel types.

## Adding New Work

- **New planning stage:** [agent/workflows/add-planning-module.md](agent/workflows/add-planning-module.md)
- **New route feature:** [agent/workflows/add-route-slice.md](agent/workflows/add-route-slice.md)
- **Boundary review checklist:** [agent/workflows/review-boundaries.md](agent/workflows/review-boundaries.md) and [agent/workflows/scaffold-quality-check.md](agent/workflows/scaffold-quality-check.md)

## Environment

Copy `.env.example` to `.env` and provide:
- `INVENTREE_BASE_URL` — InvenTree instance URL
- `INVENTREE_API_TOKEN` — API token
