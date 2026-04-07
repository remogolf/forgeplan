# Committed Data Layer

The committed-data layer is the app's reality baseline from InvenTree.

It is responsible for loading, normalizing, and auditing the current committed state for:

- sales orders
- build orders
- purchase orders
- stock positions
- BOM structure
- supplier parts
- supplier lead-time inputs

## Boundary

The committed-data layer sits between raw InvenTree transport and future planning logic.

Flow:

`InvenTree API -> src/lib/services/inventree -> src/lib/normalizers -> src/lib/services/committed-data -> domain consumers`

## Rules

- Raw transport types stay in `src/lib/types/inventree.ts`.
- Endpoint readers stay in `src/lib/services/inventree/`.
- Raw records never flow directly into routes, stores, components, or planning services.
- Normalized domain models represent the committed plan, not scenario output.
- Capability gaps and ambiguity must be surfaced in `capabilityReport` and docs.

## Output

`loadCommittedFoundation` returns:

- normalized committed domain entities
- traceable source references
- normalization issues
- a machine-readable capability report

This output is the baseline for later planning slices, but it does not contain planning recommendations.

## Phase 1 Models

Normalized committed models currently produced:

- `SalesOrder`
- `BuildOrder`
- `PurchaseOrder`
- `StockPosition`
- `Part`
- `BOM`
- `SupplierPart`
- `LeadTimeInfo`

These contracts are the only committed-data shapes that downstream planning code should consume.
