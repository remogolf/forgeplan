# Add Route Slice

## Goal

Add a route-level feature without breaking architectural boundaries.

## Process

1. Read the target route, shared layout, and related panels.
2. Identify which service boundary the route should call.
3. Add or refine presentational components if needed.
4. Keep route code focused on page composition and explicit service invocation.
5. Add tests for route composition behavior if the slice becomes stateful.

## Avoid

- route-local business logic
- direct API calls in components
- giant page files
