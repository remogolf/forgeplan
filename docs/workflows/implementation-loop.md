# Implementation Loop

Future implementation iterations should stay small and disciplined.

## Loop

1. Inspect
   - Read the affected route, component, domain, and service files first.
   - Confirm which layer the change belongs to.

2. Classify
   - Is the change domain, planning service, integration, store, or UI composition?
   - If it crosses layers, define the contract first.

3. Implement A Small Slice
   - Add the smallest vertical change that proves the next step.
   - Keep route files thin.
   - Keep logic in explicit services.

4. Test
   - Add or update unit tests for planning logic.
   - Add component or integration coverage only where behavior crosses boundaries.

5. Summarize
   - Explain the files changed, boundaries preserved, and remaining risks.

6. Stop
   - Do not opportunistically expand scope once the slice is complete.
