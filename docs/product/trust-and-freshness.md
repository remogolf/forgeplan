# Trust and Freshness

The ForgePlan cockpit is built on the principle of **honest planning**. Users must be able to trust the data they see and understand the assumptions driving the results.

## Sync Status & Freshness

The application explicitly tracks the freshness of the committed baseline data from InvenTree.

- **Baseline Fresh:** The data was successfully synced recently (configurable, default 60 minutes).
- **Stale Baseline:** The data is older than the threshold. A warning banner is shown to alert the user.
- **Sync Failed:** If a refresh attempt fails, the app keeps the last successful cached baseline but displays a danger-toned warning with the specific error message.

## Assumption Visibility

Planning is an exercise in assumptions. ForgePlan makes these assumptions explicit rather than hidden in configuration.

- **Baseline vs. Override:** The UI clearly distinguishes between values coming from InvenTree (baseline) and manual scenario overrides.
- **Active Assumptions Panel:** A dedicated section in the cockpit lists all active capacity, lead-time, and quantity-rule assumptions.
- **Missing Data:** If an assumption is missing (e.g., no lead time for a supplier part), it is highlighted as a risk to the plan's accuracy.

## Data Quality & Confidence

The planning engine detects and surfaces data-level issues that affect the reliability of the plan.

- **Missing BOMs:** Assemblies without BOMs are flagged as errors since they block demand explosion.
- **Ambiguous Suppliers:** Parts with multiple suppliers but no clear default are highlighted for manual review.
- **Normalization Gaps:** Any issues encountered during the translation of raw InvenTree data into domain models are propagated to the cockpit.

## Production Hardening

- **Defensive Components:** UI components use robust guards and derived state to prevent hydration errors or crashes during data transitions.
- **Deterministic Planning:** The planning pipeline is a pure transformation of inputs, ensuring consistent results across recomputations.
- **Graceful Degradation:** If critical data is missing, the app flags the specific area as "Infeasible" or "At Risk" rather than providing a false sense of certainty.
