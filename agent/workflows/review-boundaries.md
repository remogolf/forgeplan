# Review Boundaries

Use this checklist before accepting a change.

## Questions

- Does the change mix historical, committed, and scenario data without saying so?
- Did any route file absorb business logic?
- Did any Svelte component start performing planning calculations?
- Did a store become a hidden orchestrator?
- Is the change traceable to a specific stage in the planning chain?
- Are delay reasons and statuses typed instead of implied by UI text?
- Did integration logic stay under `src/lib/services/inventree`?
