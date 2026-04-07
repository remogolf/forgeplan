# Data Capability Audit

Phase 1 establishes the committed-data foundation and reports what the app can rely on from InvenTree today.

## Current Audit Sources

- OpenAPI schema review from `docs/InvenTree API.yaml`
- typed endpoint readers
- normalization issues produced at runtime
- developer verification route at `/dev/committed-foundation`
- machine-readable developer verification at `/dev/committed-foundation/report`

## Entity Coverage

### Sales Orders

- Header and line endpoints are available.
- Line quantities, allocated quantities, shipped quantities, part references, and target dates are exposed.
- Due-date reliability depends on whether line-level or order-level target dates are populated in live data.

### Build Orders

- Build orders expose part, quantity, completed quantity, start date, target date, completion date, and sales-order linkage.
- Statuses are visible, but semantic mapping depends on configured labels and custom states.

### Purchase Orders

- Purchase orders and line items expose supplier linkage, ordered quantity, received quantity, target date, supplier part, and internal part.
- Outstanding quantity is derived from quantity minus received quantity.

### Stock

- Stock exposes part, location, quantity, allocated quantity, and upstream/downstream order references.
- Availability is derived from quantity minus allocated quantity.

### BOM

- BOM lines expose parent, component, quantity, attrition, setup quantity, substitutes, and validation flags.
- Variant and revision complexity remains a later-phase concern.

### Supplier Lead Time

- Lead time is not a first-class supplier-part field in the inspected schema.
- Phase 1 checks supplier-part parameters first and simple supplier-part notes second.
- Ambiguity is preserved when multiple lead-time-looking parameters exist.
- Ambiguous supplier lead times are intentionally not promoted to numeric planning input.

## Runtime Output

The capability report is returned from `loadCommittedFoundation()` and includes:

- endpoints used
- field presence counts
- observed statuses
- normalized record counts
- normalization issues
- documented assumptions and ambiguities

Treat that report as the operational source of truth for what the app can trust in a specific environment.

## Live Validation Snapshot

Validation was run against the configured InvenTree instance on April 1, 2026 through the developer audit endpoint.

Observed normalized counts:

- sales orders: 2
- build orders: 2
- purchase orders: 1
- stock positions: 10
- parts: 7
- BOMs: 1
- supplier parts: 5
- lead-time records: 5

Observed live status usage:

- sales orders: status `10` / `Pending`
- build orders: status `10` / `Pending`
- purchase orders: status `10` / `Pending`

Observed live data gaps and cautions:

- sales-order lines did not carry line-level `target_date`; order-level `target_date` was required as fallback
- build orders currently had no linked `sales_order` values in the committed sample
- stock records showed location and allocation clearly, but no active `supplier_part`, `purchase_order`, or `sales_order` links in the current sample
- supplier lead time appears parameter-driven in the validated environment
- supplier-part filtered reads may fail even though the schema documents the filter
- ambiguous supplier-part lead times should be treated as review-required, not planning-ready

Use the machine-readable report from `/dev/committed-foundation/report` during development whenever this environment changes.

## Environment And Safety

- The committed-data layer reads server-only credentials from `.env` via:
  - `INVENTREE_BASE_URL`
  - `INVENTREE_API_TOKEN`
- Credentials are never surfaced in UI, logs, or generated docs.
