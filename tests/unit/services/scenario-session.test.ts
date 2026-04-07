import { beforeEach, describe, expect, it, vi } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';

const persistenceMocks = vi.hoisted(() => ({
	listSavedScenarioSummaries: vi.fn(),
	createSavedScenarioDocument: vi.fn(),
	saveScenarioDocument: vi.fn(),
	loadScenarioDocument: vi.fn(),
	hydrateScenarioDocument: vi.fn()
}));

vi.mock('$lib/services/scenarios/persistence', () => ({
	listSavedScenarioSummaries: persistenceMocks.listSavedScenarioSummaries,
	createSavedScenarioDocument: persistenceMocks.createSavedScenarioDocument,
	saveScenarioDocument: persistenceMocks.saveScenarioDocument,
	loadScenarioDocument: persistenceMocks.loadScenarioDocument,
	hydrateScenarioDocument: persistenceMocks.hydrateScenarioDocument
}));

describe('scenario session service', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('filters saved scenario summaries by focused finished good', async () => {
		persistenceMocks.listSavedScenarioSummaries.mockReturnValue([
			{
				id: 'scenario:a',
				name: 'A',
				focusPartId: 'part:fg-1000',
				savedAt: '2026-04-02T10:00:00Z',
				baselineGeneratedAt: '2026-04-01T00:00:00Z'
			},
			{
				id: 'scenario:b',
				name: 'B',
				focusPartId: 'part:other',
				savedAt: '2026-04-02T11:00:00Z',
				baselineGeneratedAt: '2026-04-01T00:00:00Z'
			}
		]);

		const { listScenarioSessionSummaries } = await import('$lib/services/scenarios/session');

		expect(listScenarioSessionSummaries('part:fg-1000')).toEqual([
			{
				id: 'scenario:a',
				name: 'A',
				focusPartId: 'part:fg-1000',
				savedAt: '2026-04-02T10:00:00Z',
				baselineGeneratedAt: '2026-04-01T00:00:00Z'
			}
		]);
	});

	it('hydrates a saved scenario and reports baseline mismatch honestly', async () => {
		persistenceMocks.loadScenarioDocument.mockReturnValue({
			version: 1,
			focusPartId: 'part:fg-1000',
			savedAt: '2026-04-02T10:00:00Z',
			state: {
				id: 'scenario:stored',
				name: 'Stored Scenario'
			}
		});
		persistenceMocks.hydrateScenarioDocument.mockReturnValue({
			scenario: {
				...baselineScenarioSeed.scenario,
				id: 'scenario:stored',
				name: 'Stored Scenario'
			},
			projectedDemandEntries: baselineScenarioSeed.projectedDemandEntries,
			baselineMismatch: true
		});
		persistenceMocks.listSavedScenarioSummaries.mockReturnValue([
			{
				id: 'scenario:stored',
				name: 'Stored Scenario',
				focusPartId: 'part:fg-1000',
				savedAt: '2026-04-02T10:00:00Z',
				baselineGeneratedAt: '2026-04-01T00:00:00Z'
			}
		]);

		const { loadScenarioSession } = await import('$lib/services/scenarios/session');
		const result = loadScenarioSession({
			scenarioId: 'scenario:stored',
			baselineScenario: baselineScenarioSeed.scenario
		});

		expect(result?.scenario.id).toBe('scenario:stored');
		expect(result?.baselineMismatchMessage).toContain('older committed baseline snapshot');
		expect(result?.lastSavedAt).toBe('2026-04-02T10:00:00Z');
	});
});
