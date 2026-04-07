# InvenTree Integration Rules

Live InvenTree reads are implemented for the committed-data foundation. Preserve these rules for every new endpoint.

## Boundary Rules

- Keep raw endpoint access inside `src/lib/services/inventree`.
- Map remote payloads into local domain models inside `src/lib/normalizers` before handing them to planning or route consumers.
- Do not put raw fetch logic in components, routes, or stores.
- Keep committed data separate from scenario data.
- Keep environment loading server-side only.

## Contract Rules

- Type request inputs and response mapping explicitly.
- Prefer narrow endpoint modules such as `parts`, `stock`, `builds`, and `orders`.
- Keep auth handling separate from business-specific mapping.
- Keep pagination, transport errors, and auth headers in the shared client instead of re-implementing them per endpoint.
- Keep each endpoint module read-focused unless a later phase explicitly adds write flows.

## Product Rules

- Committed InvenTree data is an input layer, not the scenario engine itself.
- Scenario recommendations may refer to committed objects, but should not overwrite them in memory without an explicit translation step.
- Supplier lead time is a committed-data input and must stay traceable to its source field or parameter.
