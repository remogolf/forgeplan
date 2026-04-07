# Scenario Management

Scenario management in the current app is intentionally simple and local.

## Persistence Design

Saved scenarios are stored in browser local storage.

Persisted data includes:

- scenario metadata
- planning horizon
- demand projection entries
- capacity overrides
- lead-time overrides
- schedule overrides
- quantity rules
- policy flags

Persisted data does not include calculated planning outputs as authoritative state.

## Supported Actions

- save current scenario
- load saved scenario
- duplicate current scenario
- rename current scenario
- reset current scenario back to the current committed baseline seed

## Baseline Compatibility

Each saved scenario keeps a baseline reference:

- focus part id
- committed baseline generated timestamp

When a saved scenario is loaded against a newer committed baseline, the app:

- hydrates the saved assumptions onto the current baseline shape
- preserves the saved demand and overrides
- surfaces a baseline mismatch message honestly

## Current Limitations

- persistence is local to the current browser
- there is no shared multi-user scenario store
- there is no scenario comparison dashboard yet
