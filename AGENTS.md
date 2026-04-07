# ForgePlan3 Agent Rules

## Purpose

ForgePlan3 is an internal planning cockpit on top of InvenTree. The core causality must stay visible in both code and UI:

`SO demand -> FG shortage -> BO scheduling -> component demand -> PO scheduling -> feasibility correction -> adjusted BO dates -> adjusted SO dates`

## Architecture Boundaries

- Keep route files focused on page composition and page-level data wiring.
- Keep Svelte components presentational or interaction-focused, never planning-engine hosts.
- Keep business logic in `src/lib/domain` and `src/lib/services`.
- Keep InvenTree access in `src/lib/services/inventree`.
- Keep raw InvenTree response shapes inside `src/lib/services/inventree` and `src/lib/normalizers` only.
- Use `docs/InvenTree API.yaml` as the schema reference when adding or auditing InvenTree endpoint work, and document live-instance compatibility deviations explicitly.
- Keep stores thin. They may hold UI/shared state but must not become hidden planning engines.
- Keep scenario persistence focused on scenario inputs and control assumptions, never on calculated outputs as authoritative state.
- Planning controls must edit scenario assumptions only. They must not mutate committed baseline data or silently redefine the baseline in UI code.
- Preserve the three data layers:
  - historical actuals
  - current committed plan
  - scenario plan
- Propagate explicit delay reasons across BO and SO outputs. Do not replace them with generic late/blocked labels.
- Surface trust-critical uncertainty explicitly. Missing, stale, fallback, or ambiguous data must be visible in typed outputs and UI summaries.

## Durable Coding Rules

- Use explicit names over clever names.
- Add new planning stages as narrow service modules, not as generic frameworks.
- Extend existing domain contracts before inventing parallel types.
- Prefer interfaces and string unions over classes.
- Do not mix committed data and scenario recommendations in the same structure unless the type makes the distinction explicit.
- Planning controls may change scenario assumptions only. They must never mutate committed baseline data.
- Sync/freshness metadata must remain explicit and separate from scenario persistence metadata.
- Every new InvenTree endpoint integration must follow `reader -> normalizer -> committed/service consumer`.
- Missing BOM data, missing supplier mapping, and missing lead-time data must stay explicit in service outputs and docs.
- Performance cleanup must preserve deterministic behavior and architectural clarity. Do not hide planning behavior behind opaque caches.

## Testing Expectations

- Add tests alongside each real implementation slice.
- Unit tests belong around pure planning modules.
- Component tests belong around reusable UI panels and route composition behavior.
- Integration tests should cover vertical slices across domain -> service -> route boundaries.

## What Must Not Be Done

- Do not put planning calculations in routes.
- Do not put planning calculations in Svelte components.
- Do not add raw InvenTree fetch logic in components or stores.
- Do not pass raw InvenTree API payloads into domain, planning, route, or store code.
- Do not hide business rules inside stores.
- Do not collapse SO, BO, and PO logic into one giant module.
- Do not blur historical actuals, committed plan, and scenario plan.
- Do not persist planning outputs as if they were scenario truth.

## Commands

- `npm run dev`
- `npm run check`
- `npm run build`
- `npm run preview`
- `npm run test`

Use fixture-based tests for normalizers and committed-data aggregation when live API access is not part of the test.
