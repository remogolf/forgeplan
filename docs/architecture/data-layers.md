# Data Layers

ForgePlan3 separates planning data into three layers that must never be blurred.

## 1. Historical Actuals

What has already happened.

Examples:

- completed build orders
- received purchase orders
- shipped sales orders
- stock movement history

Rules:

- treat as factual and immutable for planning calculations
- do not overwrite with scenario assumptions
- use for reference, trend context, and reconciliation

## 2. Current Committed Plan

What already exists in InvenTree and is currently planned or open.

Examples:

- open sales orders
- open build orders
- open purchase orders
- current stock positions

Rules:

- preserve as a distinct input layer
- do not silently mutate committed dates to satisfy scenario logic
- if a scenario changes them, surface that as an adjusted recommendation, not as raw committed truth

## 3. Scenario Plan

What the cockpit simulates, edits, or recommends.

Examples:

- projected SO demand
- recommended BO schedule
- recommended PO schedule
- adjusted SO due dates

Rules:

- keep scenario data explicit in names and types
- never merge into committed structures without a deliberate translation step
- support multiple future scenarios without contaminating committed inputs

## Implementation Guidance

- Types should mark layer intent where relevant.
- UI should label whether data is historical, committed, or scenario-derived.
- Services should accept committed inputs and scenario inputs separately whenever the distinction matters.

## Visual System (Design Rules)

To prevent confusion between layers, all UI components (charts, tables, badges, pills, labels, detail panels) must strictly adhere to the following visual language:

### 1. Historical Actuals (What happened)
*   **Visual Rule:** Muted / faded / background
*   **Appearance:** Grayscale, reduced opacity, non-interactive appearance.
*   **CSS Classes:** `.layer-historical` (varies based on context).
*   **Goal:** Provides reference without distracting from current action.

### 2. Current Committed Plan (What is firmly planned)
*   **Visual Rule:** Solid / neutral / authoritative
*   **Appearance:** High contrast dark grays/blues, solid backgrounds or borders, clean typography.
*   **CSS Classes:** `.layer-committed` (varies based on context).
*   **Goal:** Represents the source of truth that the user is currently working against.

### 3. Scenario Plan (What is recommended/simulated)
*   **Visual Rule:** Highlighted / accented / editable
*   **Appearance:** Primary brand colors (e.g., blue), dashed/dotted borders for projections, clear interactive affordances.
*   **CSS Classes:** `.layer-scenario` (varies based on context).
*   **Goal:** Clearly flags data that is speculative, simulated, or requires action.
