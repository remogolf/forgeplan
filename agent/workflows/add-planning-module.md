# Add Planning Module

## Goal

Add one explicit planning step that maps cleanly to the product causality chain.

## Process

1. Name the module after the planning step.
2. Define input and output contracts first.
3. Reuse domain types from `src/lib/domain`.
4. Keep the module testable in isolation.
5. Document delay reasons and status outputs explicitly.

## Avoid

- generic engine abstractions
- mixing multiple planning stages in one file
- hiding behavior inside stores or UI code
