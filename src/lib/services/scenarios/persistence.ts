import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { EntityId, ISODateTimeString, ScenarioId } from '$lib/types/common';
import {
	createPersistedScenarioState,
	hydrateScenarioFromPersistedState,
	type PersistedScenarioState
} from '$lib/services/scenarios/scenario-controls';

const SCENARIO_STORAGE_KEY = 'forgeplan3:scenario-documents:v1';
export const SCENARIO_STORAGE_VERSION = 1 as const;

export interface SavedScenarioDocument {
	version: typeof SCENARIO_STORAGE_VERSION;
	focusPartId: EntityId | null;
	savedAt: ISODateTimeString;
	state: PersistedScenarioState;
}

export interface SavedScenarioSummary {
	id: ScenarioId;
	name: string;
	description?: string;
	focusPartId: EntityId | null;
	savedAt: ISODateTimeString;
	baselineGeneratedAt: ISODateTimeString | null;
}

interface StorageLike {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

function getBrowserStorage(): StorageLike | null {
	if (typeof localStorage === 'undefined') {
		return null;
	}

	return localStorage;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function parseStoredDocuments(rawValue: string | null): SavedScenarioDocument[] {
	if (!rawValue) {
		return [];
	}

	try {
		const parsedValue = JSON.parse(rawValue);

		if (!Array.isArray(parsedValue)) {
			return [];
		}

		return parsedValue.filter((value): value is SavedScenarioDocument => {
			if (!isRecord(value) || !isRecord(value.state)) {
				return false;
			}

			return (
				value.version === SCENARIO_STORAGE_VERSION &&
				typeof value.savedAt === 'string' &&
				typeof value.state.id === 'string' &&
				typeof value.state.name === 'string' &&
				Array.isArray(value.state.projectedDemandEntries)
			);
		});
	} catch {
		return [];
	}
}

function writeDocuments(documents: SavedScenarioDocument[], storage?: StorageLike | null): void {
	const targetStorage = storage ?? getBrowserStorage();

	if (!targetStorage) {
		return;
	}

	targetStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(documents));
}

export function listSavedScenarioDocuments(storage?: StorageLike | null): SavedScenarioDocument[] {
	const targetStorage = storage ?? getBrowserStorage();

	if (!targetStorage) {
		return [];
	}

	return parseStoredDocuments(targetStorage.getItem(SCENARIO_STORAGE_KEY)).sort((left, right) =>
		right.savedAt.localeCompare(left.savedAt)
	);
}

export function listSavedScenarioSummaries(storage?: StorageLike | null): SavedScenarioSummary[] {
	return listSavedScenarioDocuments(storage).map((document) => ({
		id: document.state.id,
		name: document.state.name,
		description: document.state.description,
		focusPartId: document.focusPartId,
		savedAt: document.savedAt,
		baselineGeneratedAt: document.state.baseline.generatedAt
	}));
}

export function createSavedScenarioDocument(input: {
	scenario: Scenario;
	projectedDemandEntries: DemandProjectionEntry[];
}): SavedScenarioDocument {
	const savedAt = new Date().toISOString();

	return {
		version: SCENARIO_STORAGE_VERSION,
		focusPartId: input.scenario.baseline.focusPartId,
		savedAt,
		state: createPersistedScenarioState(input)
	};
}

export function saveScenarioDocument(
	document: SavedScenarioDocument,
	storage?: StorageLike | null
): SavedScenarioDocument[] {
	const existingDocuments = listSavedScenarioDocuments(storage).filter(
		(existingDocument) => existingDocument.state.id !== document.state.id
	);
	const nextDocuments = [...existingDocuments, document].sort((left, right) =>
		right.savedAt.localeCompare(left.savedAt)
	);

	writeDocuments(nextDocuments, storage);

	return nextDocuments;
}

export function loadScenarioDocument(
	scenarioId: ScenarioId,
	storage?: StorageLike | null
): SavedScenarioDocument | null {
	return (
		listSavedScenarioDocuments(storage).find((document) => document.state.id === scenarioId) ?? null
	);
}

export function hydrateScenarioDocument(input: {
	document: SavedScenarioDocument;
	baselineScenario: Scenario;
}): {
	scenario: Scenario;
	projectedDemandEntries: DemandProjectionEntry[];
	baselineMismatch: boolean;
} {
	return {
		scenario: hydrateScenarioFromPersistedState({
			baselineScenario: input.baselineScenario,
			persistedState: input.document.state
		}),
		projectedDemandEntries: input.document.state.projectedDemandEntries.map((entry) => ({ ...entry })),
		baselineMismatch:
			input.document.state.baseline.generatedAt !== input.baselineScenario.baseline.generatedAt
	};
}
