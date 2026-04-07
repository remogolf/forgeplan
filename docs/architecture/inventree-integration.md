# InvenTree Integration

Phase 1 uses InvenTree as a read-only committed-data source.

## Foundation Pieces

- `src/lib/server/inventree-config.ts`
  Server-only env loading for `INVENTREE_BASE_URL` and `INVENTREE_API_TOKEN`
- `src/lib/services/inventree/client.ts`
  Shared HTTP client with token auth, pagination support, timeout handling, and centralized errors
- `src/lib/services/inventree/*.ts`
  Narrow raw readers for orders, builds, stock, parts, BOM, suppliers, and parameters
- `src/lib/normalizers/*.ts`
  Pure adapters from raw InvenTree records into internal domain contracts

The OpenAPI source of truth for this slice is `docs/InvenTree API.yaml`. It is used as the reference
for endpoint discovery, response-field expectations, and capability-audit notes, while the live
instance remains the final authority for compatibility quirks.

## Endpoint Pattern

Each new endpoint should follow this path:

1. Define or extend raw transport types in `src/lib/types/inventree.ts`
2. Add a narrow read module under `src/lib/services/inventree/`
3. Add or extend a pure normalizer under `src/lib/normalizers/`
4. Consume the normalized output from a committed-data or planning service

## Error Handling

- HTTP, timeout, and pagination errors are raised by the shared client.
- Missing or ambiguous business fields are captured as normalization issues and capability-report notes.
- Secrets must never be written to logs, UI, or docs.

## Live API Notes

During the Phase 1 validation pass on April 1, 2026:

- status endpoints such as `/api/order/so/status/`, `/api/order/po/status/`, and `/api/build/status/` returned a status-class object with keyed values, not paginated lists
- the supplier-part endpoint accepted broad reads but rejected at least one part-filtered query with HTTP 400, so the committed-data loader now falls back to broad active reads plus local filtering when required

These behaviors are handled in code and should be preserved as explicit compatibility rules until proven unnecessary.

Lead-time extraction is intentionally conservative:

- a single matching supplier-part parameter may produce a numeric lead time
- a parseable supplier-part note may be used only when no lead-time parameter is selected
- ambiguous multiple lead-time-like parameters are reported as issues and are not promoted to planning-ready numeric days

## Current Read Scope

Phase 1 reads:

- `/api/order/so/`
- `/api/order/so-line/`
- `/api/order/so/status/`
- `/api/build/`
- `/api/build/status/`
- `/api/order/po/`
- `/api/order/po-line/`
- `/api/order/po/status/`
- `/api/stock/`
- `/api/part/`
- `/api/bom/`
- `/api/company/part/`
- `/api/parameter/`
- `/api/parameter/template/`
- `/api/user/me/`

Writes are intentionally out of scope.

## Developer Verification

Phase 1 includes two dev-only verification entry points:

- `/dev/committed-foundation`
  Human-readable sanitized committed-data audit page
- `/dev/committed-foundation/report`
  Machine-readable JSON summary of normalized counts, issues, and capability sections
