import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import {
	createSavedScenarioDocument,
	hydrateScenarioDocument,
	listSavedScenarioSummaries,
	loadScenarioDocument,
	saveScenarioDocument
} from '$lib/services/scenarios/persistence';

class MemoryStorage {
	private store = new Map<string, string>();

	getItem(key: string): string | null {
		return this.store.get(key) ?? null;
	}

	setItem(key: string, value: string): void {
		this.store.set(key, value);
	}
}

describe('scenario persistence', () => {
	it('round-trips a saved scenario document', () => {
		const storage = new MemoryStorage();
		const document = createSavedScenarioDocument({
			scenario: baselineScenarioSeed.scenario,
			projectedDemandEntries: baselineScenarioSeed.projectedDemandEntries
		});

		saveScenarioDocument(document, storage);

		const loadedDocument = loadScenarioDocument(baselineScenarioSeed.scenario.id, storage);
		const summaries = listSavedScenarioSummaries(storage);

		expect(loadedDocument?.state.name).toBe(baselineScenarioSeed.scenario.name);
		expect(summaries[0]).toMatchObject({
			id: baselineScenarioSeed.scenario.id,
			focusPartId: 'part:fg-1000'
		});
	});

	it('hydrates a saved scenario back onto the current baseline and flags mismatch honestly', () => {
		const storage = new MemoryStorage();
		const document = createSavedScenarioDocument({
			scenario: baselineScenarioSeed.scenario,
			projectedDemandEntries: baselineScenarioSeed.projectedDemandEntries
		});

		saveScenarioDocument(document, storage);

		const loadedDocument = loadScenarioDocument(baselineScenarioSeed.scenario.id, storage);

		expect(loadedDocument).not.toBeNull();

		const hydrated = hydrateScenarioDocument({
			document: loadedDocument!,
			baselineScenario: {
				...baselineScenarioSeed.scenario,
				baseline: {
					...baselineScenarioSeed.scenario.baseline,
					generatedAt: '2026-04-08T00:00:00Z'
				}
			}
		});

		expect(hydrated.scenario.name).toBe(baselineScenarioSeed.scenario.name);
		expect(hydrated.projectedDemandEntries).toHaveLength(
			baselineScenarioSeed.projectedDemandEntries.length
		);
		expect(hydrated.baselineMismatch).toBe(true);
	});

	it('hydrates projected demand entries as editable copies instead of storage-backed references', () => {
		const storage = new MemoryStorage();
		const document = createSavedScenarioDocument({
			scenario: baselineScenarioSeed.scenario,
			projectedDemandEntries: baselineScenarioSeed.projectedDemandEntries
		});

		saveScenarioDocument(document, storage);

		const loadedDocument = loadScenarioDocument(baselineScenarioSeed.scenario.id, storage);

		expect(loadedDocument).not.toBeNull();

		const hydrated = hydrateScenarioDocument({
			document: loadedDocument!,
			baselineScenario: baselineScenarioSeed.scenario
		});

		hydrated.projectedDemandEntries[0].quantity = 999;

		expect(loadedDocument?.state.projectedDemandEntries[0].quantity).toBe(
			baselineScenarioSeed.projectedDemandEntries[0].quantity
		);
	});

	it('ignores invalid stored payloads instead of crashing scenario persistence', () => {
		const storage = new MemoryStorage();

		storage.setItem('forgeplan3:scenario-documents:v1', '{"invalid":true}');

		expect(listSavedScenarioSummaries(storage)).toEqual([]);
		expect(loadScenarioDocument('scenario:missing', storage)).toBeNull();
	});
});
