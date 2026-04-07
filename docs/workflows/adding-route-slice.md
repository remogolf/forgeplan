# Adding A Route Slice

Routes in ForgePlan3 are composition boundaries.

## Route Rules

- Put page composition in `src/routes`.
- Put reusable presentation in `src/lib/components`.
- Put business logic in services and domain modules.
- Use stores only for shared state or editing state, never hidden calculations.

## Suggested Flow

1. Define the route's user purpose.
2. Reuse or add presentational panels.
3. Add or extend page-level load data only when necessary.
4. Call service boundaries explicitly.
5. Keep the route readable enough that its logic can be understood in one pass.
