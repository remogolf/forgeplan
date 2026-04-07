# Adding A Planning Module

When a new planning step is needed, add it as a narrow module under `src/lib/services/planning`.

## Rules

- Name the module after the planning step, not after a vague engine concept.
- Define typed input and output contracts first.
- Import domain types instead of inventing local parallel shapes.
- Keep the module pure where possible.
- Add unit tests before or alongside real logic.

## Checklist

1. Confirm the step's place in the planning chain.
2. Add or extend domain contracts only where needed.
3. Create one focused service module.
4. Wire route or store usage through explicit calls, not hidden side effects.
5. Add tests for happy path, constraints, and delay reason behavior.
