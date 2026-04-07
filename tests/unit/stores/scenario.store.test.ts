import { get } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { scenarioStore } from '$lib/stores/scenario.store';

describe('scenarioStore', () => {
	afterEach(() => {
		scenarioStore.reset();
	});

	it('tracks dirty state for editable assumptions and resets to baseline', () => {
		scenarioStore.initializeFromSeed(
			baselineScenarioSeed.scenario,
			baselineScenarioSeed.projectedDemandEntries
		);
		scenarioStore.setDefaultCapacityUnits('6');
		scenarioStore.setLeadTimeOverride(
			{
				subjectType: 'finished-good',
				subjectId: 'part:fg-1000',
				partId: 'part:fg-1000',
				supplierId: null,
				label: 'FG-1000'
			},
			'9'
		);
		scenarioStore.setProjectionQuantity('projection:fg-1000:2026-W15', 12);

		let state = get(scenarioStore);

		expect(state.hasUnsavedChanges).toBe(true);
		expect(state.scenarioDraft?.defaultCapacityUnits).toBe(6);
		expect(
			state.scenarioDraft?.leadTimeOverrides.find(
				(override) => override.subjectType === 'finished-good'
			)?.leadTimeDays
		).toBe(9);
		expect(state.projectionEdits.find((entry) => entry.id === 'projection:fg-1000:2026-W15')?.quantity).toBe(12);

		scenarioStore.resetToBaseline();
		state = get(scenarioStore);

		expect(state.hasUnsavedChanges).toBe(false);
		expect(state.scenarioDraft?.defaultCapacityUnits).toBe(
			baselineScenarioSeed.scenario.defaultCapacityUnits
		);
		expect(state.scenarioDraft?.leadTimeOverrides).toHaveLength(0);
		expect(state.projectionEdits.find((entry) => entry.id === 'projection:fg-1000:2026-W15')?.quantity).toBe(
			baselineScenarioSeed.projectedDemandEntries[0].quantity
		);
	});

	it('can reset a single projected-demand bucket back to the baseline value', () => {
		scenarioStore.initializeFromSeed(
			baselineScenarioSeed.scenario,
			baselineScenarioSeed.projectedDemandEntries
		);
		scenarioStore.setProjectionQuantity('projection:fg-1000:2026-W15', 12);
		scenarioStore.resetProjectionEntry('projection:fg-1000:2026-W15');

		const state = get(scenarioStore);

		expect(state.projectionEdits.find((entry) => entry.id === 'projection:fg-1000:2026-W15')?.quantity).toBe(
			baselineScenarioSeed.projectedDemandEntries[0].quantity
		);
		expect(state.hasUnsavedChanges).toBe(false);
	});

	it('tracks manual schedule overrides as scenario changes and can reset them', () => {
		scenarioStore.initializeFromSeed(
			baselineScenarioSeed.scenario,
			baselineScenarioSeed.projectedDemandEntries
		);
		scenarioStore.setScheduleOverride(
			'build-order',
			'bo-plan:1',
			'2026-04-20',
			'2026-04-27'
		);

		let state = get(scenarioStore);

		expect(state.hasUnsavedChanges).toBe(true);
		expect(state.scenarioDraft?.scheduleOverrides).toEqual([
			{
				entityType: 'build-order',
				entityId: 'bo-plan:1',
				startDate: '2026-04-20',
				endDate: '2026-04-27'
			}
		]);

		scenarioStore.resetScheduleOverride('build-order', 'bo-plan:1');
		state = get(scenarioStore);

		expect(state.scenarioDraft?.scheduleOverrides).toEqual([]);
		expect(state.hasUnsavedChanges).toBe(false);
	});

	it('can duplicate, mark saved, and load a persisted scenario draft explicitly', () => {
		scenarioStore.initializeFromSeed(
			baselineScenarioSeed.scenario,
			baselineScenarioSeed.projectedDemandEntries
		);
		scenarioStore.duplicateCurrentScenario();

		let state = get(scenarioStore);

		expect(state.selectedScenarioId).not.toBe(baselineScenarioSeed.scenario.id);
		expect(state.hasUnsavedChanges).toBe(true);

		const duplicatedId = state.selectedScenarioId!;
		scenarioStore.markSaved({
			id: duplicatedId,
			name: state.scenarioDraft?.name ?? 'Scenario Copy',
			description: state.scenarioDraft?.description,
			focusPartId: 'part:fg-1000',
			savedAt: '2026-04-02T10:00:00Z',
			baselineGeneratedAt: baselineScenarioSeed.scenario.baseline.generatedAt
		});

		state = get(scenarioStore);

		expect(state.hasUnsavedChanges).toBe(false);
		expect(state.lastSavedAt).toBe('2026-04-02T10:00:00Z');

		scenarioStore.loadPersistedScenario({
			scenario: {
				...baselineScenarioSeed.scenario,
				id: 'scenario:loaded',
				name: 'Loaded Scenario',
				defaultCapacityUnits: 9
			},
			projectedDemandEntries: baselineScenarioSeed.projectedDemandEntries.map((entry) =>
				entry.id === 'projection:fg-1000:2026-W15' ? { ...entry, quantity: 11 } : entry
			),
			baselineMismatchMessage: 'Saved scenario was created against an older committed baseline snapshot.',
			lastSavedAt: '2026-04-03T09:00:00Z'
		});

		state = get(scenarioStore);

		expect(state.selectedScenarioId).toBe('scenario:loaded');
		expect(state.scenarioDraft?.defaultCapacityUnits).toBe(9);
		expect(state.projectionEdits.find((entry) => entry.id === 'projection:fg-1000:2026-W15')?.quantity).toBe(11);
		expect(state.baselineMismatchMessage).toContain('older committed baseline snapshot');
		expect(state.hasUnsavedChanges).toBe(false);
	});
});
