# Sync and Baseline State

ForgePlan strictly separates **Committed Baseline State** from **Scenario Overlay State**.

## Committed Baseline

The committed baseline represents the "truth" as recorded in InvenTree.

- **Data Foundation:** A normalized snapshot of Sales Orders, Build Orders, Purchase Orders, Stock, BOMs, and Supplier Parts.
- **Freshness:** Tracked via `baselineGeneratedAt` and `baselineFingerprint`.
- **Synchronization:** Handled by `loadCommittedFoundation`. It can be triggered via SvelteKit `load` functions (initial load) or a manual refresh action in the cockpit.

## Sync Status Modeling

The sync status is managed through the `CommittedDataSyncStatus` interface in `sync-status.ts`.

- **States:** `idle`, `syncing`, `success`, `failed`.
- **Sources:** `live` (fetched from API), `cached` (using previously fetched data).
- **Staleness Logic:** Data is considered stale if it's older than a threshold or if a sync attempt failed and the app fell back to cached data.

## Integration in UI

- **Global Context Bar:** Shows the current sync state and a refresh button.
- **Stale Data Banner:** Appears at the top of the workspace when the baseline is no longer fresh.
- **View-Model Propagation:** Freshness metadata is passed to the cockpit view models to inform data quality indicators.
