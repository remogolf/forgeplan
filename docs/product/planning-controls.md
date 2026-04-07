# Planning Controls

Phase 5 adds editable planning assumptions on top of the existing material-planning engine.

## Editable Controls

- scenario name, description, and notes
- default weekly BO capacity
- per-week capacity overrides
- finished-good build lead time
- supplier-part lead time overrides
- quantity rules for planned buys:
  - minimum order quantity
  - order multiple
  - lot size

## Baseline Vs Override

The cockpit must keep three values visible wherever practical:

- baseline value
- scenario override value
- effective value currently driving the plan

Examples:

- baseline capacity `4`, override `2`, effective `2`
- baseline supplier lead time `21`, override `14`, effective `14`
- baseline MOQ `20`, override `25`, effective `25`

If a baseline value is missing, the UI should show that honestly instead of inventing certainty.

## What Controls Affect

- capacity edits change BO scheduling and downstream SO outcomes
- lead-time edits change PO timing, material readiness, BO timing, and SO timing
- quantity-rule edits change recommended PO quantities and the rule-application labels shown with recommendations

## Current Limitations

- quantity rules are currently applied to PO recommendations only
- BO lot-size / batch-size editing is not yet active in the scheduler
- controls remain single-focus-part oriented
- controls change only the scenario layer, never committed InvenTree data
