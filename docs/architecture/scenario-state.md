# Scenario State

Scenario state is the editable assumption layer between committed InvenTree baseline data and calculated planning outputs.

## Source Of Truth

- committed data remains the source of truth for current operational reality
- scenario state is the source of truth for editable planning assumptions
- calculated outputs are derived from committed data plus scenario state

## Main State Holder

`src/lib/stores/scenario.store.ts`

The store is intentionally thin:

- holds the baseline scenario seed
- holds the current editable draft
- tracks projected demand edits
- tracks validation issues
- tracks dirty state
- tracks saved scenario summaries

It does not run planning logic itself.

## Persistence Flow

`src/lib/services/scenarios/persistence.ts`
- storage format and serialization

`src/lib/services/scenarios/session.ts`
- browser-session save/load helpers for the cockpit

`src/lib/services/scenarios/scenario-controls.ts`
- pure helpers for:
  - deriving effective capacity assumptions
  - deriving effective lead-time assumptions
  - scenario fingerprinting
  - quantity-rule helpers
  - persisted state hydration

## Recalculation Flow

1. user edits scenario assumptions
2. `scenario.store` updates the draft
3. workspace layout rebuilds the planning view from the draft scenario
4. the existing planning pipeline recalculates outputs
5. cockpit panels rerender from updated view models

There is no second hidden planning path for controls.
