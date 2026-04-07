import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import {
	createSavedScenarioDocument,
	hydrateScenarioDocument,
	listSavedScenarioSummaries,
	loadScenarioDocument,
	saveScenarioDocument,
	type SavedScenarioSummary
} from '$lib/services/scenarios/persistence';
import type { EntityId, ISODateTimeString, ScenarioId } from '$lib/types/common';

function filterSummariesByFocusPart(
	summaries: SavedScenarioSummary[],
	focusPartId: EntityId | null
): SavedScenarioSummary[] {
	return summaries.filter((summary) => summary.focusPartId === focusPartId);
}

export function listScenarioSessionSummaries(
	focusPartId: EntityId | null
): SavedScenarioSummary[] {
	return filterSummariesByFocusPart(listSavedScenarioSummaries(), focusPartId);
}

export function saveScenarioSession(input: {
	scenario: Scenario;
	projectedDemandEntries: DemandProjectionEntry[];
}): {
	savedScenario: SavedScenarioSummary;
	summaries: SavedScenarioSummary[];
} {
	const document = createSavedScenarioDocument(input);
	const documents = saveScenarioDocument(document);
	const summaries = filterSummariesByFocusPart(
		documents.map((savedDocument) => ({
			id: savedDocument.state.id,
			name: savedDocument.state.name,
			description: savedDocument.state.description,
			focusPartId: savedDocument.focusPartId,
			savedAt: savedDocument.savedAt,
			baselineGeneratedAt: savedDocument.state.baseline.generatedAt
		})),
		input.scenario.baseline.focusPartId
	);

	return {
		savedScenario: summaries.find((summary) => summary.id === input.scenario.id) ?? {
			id: input.scenario.id,
			name: input.scenario.name,
			description: input.scenario.description,
			focusPartId: input.scenario.baseline.focusPartId,
			savedAt: document.savedAt,
			baselineGeneratedAt: input.scenario.baseline.generatedAt
		},
		summaries
	};
}

export function loadScenarioSession(input: {
	scenarioId: ScenarioId;
	baselineScenario: Scenario;
}): {
	scenario: Scenario;
	projectedDemandEntries: DemandProjectionEntry[];
	baselineMismatchMessage: string | null;
	lastSavedAt: ISODateTimeString | null;
	summaries: SavedScenarioSummary[];
} | null {
	const document = loadScenarioDocument(input.scenarioId);

	if (!document) {
		return null;
	}

	const hydrated = hydrateScenarioDocument({
		document,
		baselineScenario: input.baselineScenario
	});
	const summaries = listScenarioSessionSummaries(input.baselineScenario.baseline.focusPartId);

	return {
		scenario: hydrated.scenario,
		projectedDemandEntries: hydrated.projectedDemandEntries,
		baselineMismatchMessage: hydrated.baselineMismatch
			? 'Saved scenario was created against an older committed baseline snapshot.'
			: null,
		lastSavedAt: document.savedAt,
		summaries
	};
}
