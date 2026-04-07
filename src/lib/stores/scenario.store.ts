import { writable } from 'svelte/store';
import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type {
	Scenario,
	ScenarioLeadTimeOverride,
	ScenarioScheduleOverride,
	ScenarioQuantityRule
} from '$lib/domain/planning/scenario';
import type { SavedScenarioSummary } from '$lib/services/scenarios/persistence';
import {
	applyScenarioDerivedAssumptions,
	cloneProjectionEntries,
	cloneScenario,
	createDuplicatedScenarioMetadata,
	createScenarioFingerprint,
	rebuildProjectedDemandEntries,
	rebuildScenarioHorizon,
	removeCapacityOverride,
	removeLeadTimeOverride,
	removeScheduleOverride,
	upsertCapacityOverride,
	upsertLeadTimeOverride,
	upsertScheduleOverride,
	upsertQuantityRule,
	validateOptionalWholeNumber,
	type ScenarioControlValidationIssue
} from '$lib/services/scenarios/scenario-controls';
import type { EntityId, ISODateTimeString, ScenarioId, DayBucketKey } from '$lib/types/common';

export interface ScenarioStoreState {
	selectedScenarioId: ScenarioId | null;
	baselineScenario: Scenario | null;
	baselineProjectionEntries: DemandProjectionEntry[];
	scenarioDraft: Scenario | null;
	projectionEdits: DemandProjectionEntry[];
	savedScenarios: SavedScenarioSummary[];
	hasUnsavedChanges: boolean;
	validationIssues: ScenarioControlValidationIssue[];
	baselineMismatchMessage: string | null;
	lastSavedAt: ISODateTimeString | null;
}

export const initialScenarioStoreState: ScenarioStoreState = {
	selectedScenarioId: null,
	baselineScenario: null,
	baselineProjectionEntries: [],
	scenarioDraft: null,
	projectionEdits: [],
	savedScenarios: [],
	hasUnsavedChanges: false,
	validationIssues: [],
	baselineMismatchMessage: null,
	lastSavedAt: null
};

function withValidationIssue(
	issues: ScenarioControlValidationIssue[],
	issue: ScenarioControlValidationIssue | null
): ScenarioControlValidationIssue[] {
	if (!issue) {
		return issues;
	}

	return [...issues.filter((candidate) => candidate.key !== issue.key), issue];
}

function clearValidationIssue(
	issues: ScenarioControlValidationIssue[],
	key: string
): ScenarioControlValidationIssue[] {
	return issues.filter((candidate) => candidate.key !== key);
}

function recomputeDirtyState(
	state: ScenarioStoreState,
	referenceFingerprint: string | null
): boolean {
	if (!state.scenarioDraft) {
		return false;
	}

	return (
		createScenarioFingerprint({
			scenario: state.scenarioDraft,
			projectedDemandEntries: state.projectionEdits
		}) !== referenceFingerprint
	);
}

function createScenarioStore() {
	const { subscribe, set, update } = writable<ScenarioStoreState>(initialScenarioStoreState);
	let referenceFingerprint: string | null = null;

	function updateScenario(
		state: ScenarioStoreState,
		updater: (scenario: Scenario) => Scenario
	): ScenarioStoreState {
		if (!state.scenarioDraft) {
			return state;
		}

		const nextScenario = updater(cloneScenario(state.scenarioDraft));
		const nextState = {
			...state,
			scenarioDraft: nextScenario
		};

		return {
			...nextState,
			hasUnsavedChanges: recomputeDirtyState(nextState, referenceFingerprint)
		};
	}

	return {
		subscribe,
		reset: () => {
			referenceFingerprint = null;
			set(initialScenarioStoreState);
		},
		initializeFromSeed: (scenarioDraft: Scenario | null, projectionEdits: DemandProjectionEntry[]) => {
			referenceFingerprint =
				scenarioDraft === null
					? null
					: createScenarioFingerprint({
							scenario: scenarioDraft,
							projectedDemandEntries: projectionEdits
						});

			set({
				selectedScenarioId: scenarioDraft?.id ?? null,
				baselineScenario: scenarioDraft ? cloneScenario(scenarioDraft) : null,
				baselineProjectionEntries: cloneProjectionEntries(projectionEdits),
				scenarioDraft: scenarioDraft ? cloneScenario(scenarioDraft) : null,
				projectionEdits: cloneProjectionEntries(projectionEdits),
				savedScenarios: [],
				hasUnsavedChanges: false,
				validationIssues: [],
				baselineMismatchMessage: null,
				lastSavedAt: null
			});
		},
		setSavedScenarios: (savedScenarios: SavedScenarioSummary[]) =>
			update((state) => ({ ...state, savedScenarios })),
		setScenarioMetadata: (updates: { name?: string; description?: string; notes?: string | null }) =>
			update((state) =>
				updateScenario(state, (scenarioDraft) => ({
					...scenarioDraft,
					name: updates.name ?? scenarioDraft.name,
					description: updates.description ?? scenarioDraft.description,
					notes: updates.notes ?? scenarioDraft.notes ?? null
				}))
			),
		setProjectionQuantity: (entryId: string, quantity: number) =>
			update((state) => {
				const nextState = {
					...state,
					projectionEdits: state.projectionEdits.map((entry) =>
						entry.id === entryId
							? {
									...entry,
									quantity: Number.isFinite(quantity) && quantity >= 0 ? quantity : 0
								}
							: entry
					)
				};

				return {
					...nextState,
					hasUnsavedChanges: recomputeDirtyState(nextState, referenceFingerprint)
				};
			}),
		resetProjectionEntry: (entryId: string) =>
			update((state) => {
				const baselineEntry = state.baselineProjectionEntries.find((entry) => entry.id === entryId);

				if (!baselineEntry) {
					return state;
				}

				const nextState = {
					...state,
					projectionEdits: state.projectionEdits.map((entry) =>
						entry.id === entryId
							? {
									...entry,
									quantity: baselineEntry.quantity,
									note: baselineEntry.note ?? null
								}
							: entry
					)
				};

				return {
					...nextState,
					hasUnsavedChanges: recomputeDirtyState(nextState, referenceFingerprint)
				};
			}),
		setDefaultCapacityUnits: (rawValue: string) =>
			update((state) => {
				const parsed = validateOptionalWholeNumber(rawValue, {
					key: 'capacity:default',
					label: 'Default capacity',
					allowZero: true
				});
				const nextIssues = parsed.issue
					? withValidationIssue(state.validationIssues, parsed.issue)
					: clearValidationIssue(state.validationIssues, 'capacity:default');

				if (!state.scenarioDraft || parsed.issue) {
					return {
						...state,
						validationIssues: nextIssues
					};
				}

				return {
					...updateScenario(
						{ ...state, validationIssues: nextIssues },
						(scenarioDraft) =>
							applyScenarioDerivedAssumptions(
								{
									...scenarioDraft,
									defaultCapacityUnits: parsed.value
								},
								state.baselineScenario
							)
					),
					validationIssues: nextIssues
				};
			}),
		setBucketCapacityOverride: (bucketKey: DayBucketKey, rawValue: string) =>
			update((state) => {
				const issueKey = `capacity:${bucketKey}`;
				const parsed = validateOptionalWholeNumber(rawValue, {
					key: issueKey,
					label: `Capacity for ${bucketKey}`,
					allowZero: true
				});
				const nextIssues = parsed.issue
					? withValidationIssue(state.validationIssues, parsed.issue)
					: clearValidationIssue(state.validationIssues, issueKey);

				if (!state.scenarioDraft || parsed.issue) {
					return {
						...state,
						validationIssues: nextIssues
					};
				}

				const baselineAssumption = state.scenarioDraft.capacityAssumptions.find(
					(assumption) => assumption.bucketKey === bucketKey
				);
				const nextOverrides =
					parsed.value === null
						? removeCapacityOverride(state.scenarioDraft.capacityOverrides, bucketKey)
						: upsertCapacityOverride(state.scenarioDraft.capacityOverrides, {
								resourceId: baselineAssumption?.resourceId ?? `wc:assembly:${state.scenarioDraft.id}`,
								resourceLabel: baselineAssumption?.resourceLabel ?? 'Assembly',
								bucketKey,
								availableUnits: parsed.value,
								notes: null
							});

				return {
					...updateScenario(
						{ ...state, validationIssues: nextIssues },
						(scenarioDraft) =>
							applyScenarioDerivedAssumptions(
								{
									...scenarioDraft,
									capacityOverrides: nextOverrides
								},
								state.baselineScenario
							)
					),
					validationIssues: nextIssues
				};
			}),
		setLeadTimeOverride: (
			override: Pick<ScenarioLeadTimeOverride, 'subjectType' | 'subjectId' | 'partId' | 'supplierId' | 'label'>,
			rawValue: string
		) =>
			update((state) => {
				const issueKey = `lead-time:${override.subjectType}:${override.subjectId}`;
				const parsed = validateOptionalWholeNumber(rawValue, {
					key: issueKey,
					label: `Lead time for ${override.label ?? override.subjectId}`,
					allowZero: true
				});
				const nextIssues = parsed.issue
					? withValidationIssue(state.validationIssues, parsed.issue)
					: clearValidationIssue(state.validationIssues, issueKey);

				if (!state.scenarioDraft || parsed.issue) {
					return {
						...state,
						validationIssues: nextIssues
					};
				}

				const nextOverrides =
					parsed.value === null
						? removeLeadTimeOverride(
								state.scenarioDraft.leadTimeOverrides,
								override.subjectType,
								override.subjectId
							)
						: upsertLeadTimeOverride(state.scenarioDraft.leadTimeOverrides, {
								...override,
								leadTimeDays: parsed.value
							});

				return {
					...updateScenario(
						{ ...state, validationIssues: nextIssues },
						(scenarioDraft) =>
							applyScenarioDerivedAssumptions(
								{
									...scenarioDraft,
									leadTimeOverrides: nextOverrides
								},
								state.baselineScenario
							)
					),
					validationIssues: nextIssues
				};
			}),
		setScheduleOverride: (
			entityType: ScenarioScheduleOverride['entityType'],
			entityId: EntityId,
			startDate: string,
			endDate: string
		) =>
			update((state) => {
				if (!state.scenarioDraft) {
					return state;
				}

				const normalizedStartDate = startDate.trim() === '' ? null : (startDate as `${number}-${number}-${number}`);
				const normalizedEndDate = endDate.trim() === '' ? null : (endDate as `${number}-${number}-${number}`);
				const nextOverrides =
					normalizedStartDate === null && normalizedEndDate === null
						? removeScheduleOverride(
								state.scenarioDraft.scheduleOverrides,
								entityType,
								entityId
							)
						: upsertScheduleOverride(state.scenarioDraft.scheduleOverrides, {
								entityType,
								entityId,
								startDate: normalizedStartDate,
								endDate: normalizedEndDate
							});

				return updateScenario(state, (scenarioDraft) => ({
					...scenarioDraft,
					scheduleOverrides: nextOverrides
				}));
			}),
		resetScheduleOverride: (
			entityType: ScenarioScheduleOverride['entityType'],
			entityId: EntityId
		) =>
			update((state) => {
				if (!state.scenarioDraft) {
					return state;
				}

				return updateScenario(state, (scenarioDraft) => ({
					...scenarioDraft,
					scheduleOverrides: removeScheduleOverride(
						scenarioDraft.scheduleOverrides,
						entityType,
						entityId
					)
				}));
			}),
		setQuantityRuleField: (
			partId: EntityId,
			field: keyof ScenarioQuantityRule,
			rawValue: string
		) =>
			update((state) => {
				const issueKey = `quantity-rule:${partId}:${field}`;
				const parsed = validateOptionalWholeNumber(rawValue, {
					key: issueKey,
					label: `${field} for ${partId}`
				});
				const nextIssues = parsed.issue
					? withValidationIssue(state.validationIssues, parsed.issue)
					: clearValidationIssue(state.validationIssues, issueKey);

				if (!state.scenarioDraft || parsed.issue) {
					return {
						...state,
						validationIssues: nextIssues
					};
				}

				const currentRule =
					state.scenarioDraft.quantityRules.find((rule) => rule.partId === partId) ??
					({
						partId,
						minimumOrderQuantity: null,
						orderMultiple: null,
						lotSize: null
					} satisfies ScenarioQuantityRule);
				const nextRules = upsertQuantityRule(state.scenarioDraft.quantityRules, {
					...currentRule,
					[field]: parsed.value
				});

				return {
					...updateScenario(
						{ ...state, validationIssues: nextIssues },
						(scenarioDraft) => ({
							...scenarioDraft,
							quantityRules: nextRules
						})
					),
					validationIssues: nextIssues
				};
			}),
		setHorizonWeeks: (rawValue: string) =>
			update((state) => {
				const parsed = validateOptionalWholeNumber(rawValue, {
					key: 'horizon:weeks',
					label: 'Planning horizon weeks',
					allowZero: false
				});
				const nextIssues = parsed.issue
					? withValidationIssue(state.validationIssues, parsed.issue)
					: clearValidationIssue(state.validationIssues, 'horizon:weeks');

				if (!state.scenarioDraft || parsed.issue || parsed.value === null) {
					return {
						...state,
						validationIssues: nextIssues
					};
				}

				const lookbackWeeks = state.scenarioDraft.horizon.lookbackWeeks ?? 0;
				const nextScenario = rebuildScenarioHorizon(state.scenarioDraft, parsed.value, lookbackWeeks);
				const nextProjectionEdits = rebuildProjectedDemandEntries(nextScenario, state.projectionEdits);

				const nextState = {
					...state,
					scenarioDraft: nextScenario,
					projectionEdits: nextProjectionEdits,
					validationIssues: nextIssues
				};

				return {
					...nextState,
					hasUnsavedChanges: recomputeDirtyState(nextState, referenceFingerprint)
				};
			}),
		setLookbackWeeks: (rawValue: string) =>
			update((state) => {
				const parsed = validateOptionalWholeNumber(rawValue, {
					key: 'horizon:lookback',
					label: 'Lookback weeks',
					allowZero: true
				});
				const nextIssues = parsed.issue
					? withValidationIssue(state.validationIssues, parsed.issue)
					: clearValidationIssue(state.validationIssues, 'horizon:lookback');

				if (!state.scenarioDraft || parsed.issue || parsed.value === null) {
					return {
						...state,
						validationIssues: nextIssues
					};
				}

				const totalWeekCount = state.scenarioDraft.projectionBuckets.length;
				const currentLookback = state.scenarioDraft.horizon.lookbackWeeks ?? 0;
				const horizonWeeks = totalWeekCount - currentLookback;

				const nextScenario = rebuildScenarioHorizon(state.scenarioDraft, horizonWeeks, parsed.value);
				const nextProjectionEdits = rebuildProjectedDemandEntries(nextScenario, state.projectionEdits);

				const nextState = {
					...state,
					scenarioDraft: nextScenario,
					projectionEdits: nextProjectionEdits,
					validationIssues: nextIssues
				};

				return {
					...nextState,
					hasUnsavedChanges: recomputeDirtyState(nextState, referenceFingerprint)
				};
			}),
		setCapacitySmoothingHorizonWeeks: (rawValue: string) =>
			update((state) => {
				const issueKey = 'policyFlag:capacitySmoothingHorizonWeeks';
				const parsed = validateOptionalWholeNumber(rawValue, {
					key: issueKey,
					label: 'Capacity smoothing horizon',
					allowZero: true
				});
				const nextIssues = parsed.issue
					? withValidationIssue(state.validationIssues, parsed.issue)
					: clearValidationIssue(state.validationIssues, issueKey);

				if (!state.scenarioDraft || parsed.issue) {
					return { ...state, validationIssues: nextIssues };
				}

				return {
					...updateScenario(
						{ ...state, validationIssues: nextIssues },
						(scenarioDraft) => ({
							...scenarioDraft,
							policyFlags: {
								...scenarioDraft.policyFlags,
								capacitySmoothingHorizonWeeks: parsed.value === 0 ? null : parsed.value
							}
						})
					),
					validationIssues: nextIssues
				};
			}),
		loadPersistedScenario: (input: {
			scenario: Scenario;
			projectedDemandEntries: DemandProjectionEntry[];
			baselineMismatchMessage: string | null;
			lastSavedAt: ISODateTimeString | null;
		}) => {
			referenceFingerprint = createScenarioFingerprint({
				scenario: input.scenario,
				projectedDemandEntries: input.projectedDemandEntries
			});

			update((state) => ({
				...state,
				selectedScenarioId: input.scenario.id,
				scenarioDraft: cloneScenario(input.scenario),
				projectionEdits: cloneProjectionEntries(input.projectedDemandEntries),
				hasUnsavedChanges: false,
				validationIssues: [],
				baselineMismatchMessage: input.baselineMismatchMessage,
				lastSavedAt: input.lastSavedAt
			}));
		},
		markSaved: (savedScenario: SavedScenarioSummary) => {
			referenceFingerprint = null;
			update((state) => {
				if (!state.scenarioDraft) {
					return state;
				}

				const nextScenario = {
					...state.scenarioDraft,
					id: savedScenario.id,
					updatedAt: savedScenario.savedAt
				};

				referenceFingerprint = createScenarioFingerprint({
					scenario: nextScenario,
					projectedDemandEntries: state.projectionEdits
				});

				return {
					...state,
					selectedScenarioId: savedScenario.id,
					scenarioDraft: nextScenario,
					hasUnsavedChanges: false,
					lastSavedAt: savedScenario.savedAt
				};
			});
		},
		duplicateCurrentScenario: () =>
			update((state) => {
				if (!state.scenarioDraft) {
					return state;
				}

				const duplicatedMetadata = createDuplicatedScenarioMetadata(state.scenarioDraft);

				return {
					...updateScenario(state, (scenarioDraft) => ({
						...scenarioDraft,
						...duplicatedMetadata
					})),
					selectedScenarioId: duplicatedMetadata.id,
					lastSavedAt: null
				};
			}),
		applyDraftEntries: (draftEntries: DemandProjectionEntry[]) =>
			update((state) => {
				if (!draftEntries.length) {
					return state;
				}

				const draftById = new Map(draftEntries.map((entry) => [entry.id, entry]));
				const nextProjectionEdits = state.projectionEdits.map((entry) => {
					const draft = draftById.get(entry.id);

					return draft ? { ...entry, quantity: draft.quantity } : entry;
				});
				const nextState = { ...state, projectionEdits: nextProjectionEdits };

				return {
					...nextState,
					hasUnsavedChanges: recomputeDirtyState(nextState, referenceFingerprint)
				};
			}),
		bulkSetProjectionQuantities: (updates: { entryId: string; quantity: number }[]) =>
			update((state) => {
				if (!updates.length) {
					return state;
				}

				const quantityById = new Map(updates.map((u) => [u.entryId, u.quantity]));
				const nextProjectionEdits = state.projectionEdits.map((entry) => {
					const quantity = quantityById.get(entry.id);

					if (quantity === undefined) {
						return entry;
					}

					return {
						...entry,
						quantity: Number.isFinite(quantity) && quantity >= 0 ? Math.round(quantity) : 0
					};
				});
				const nextState = { ...state, projectionEdits: nextProjectionEdits };

				return {
					...nextState,
					hasUnsavedChanges: recomputeDirtyState(nextState, referenceFingerprint)
				};
			}),
		resetToBaseline: () => {
			update((state) => {
				if (!state.baselineScenario) {
					return state;
				}

				referenceFingerprint = createScenarioFingerprint({
					scenario: state.baselineScenario,
					projectedDemandEntries: state.baselineProjectionEntries
				});

				return {
					...state,
					selectedScenarioId: state.baselineScenario.id,
					scenarioDraft: cloneScenario(state.baselineScenario),
					projectionEdits: cloneProjectionEntries(state.baselineProjectionEntries),
					hasUnsavedChanges: false,
					validationIssues: [],
					baselineMismatchMessage: null,
					lastSavedAt: null
				};
			});
		}
	};
}

export const scenarioStore = createScenarioStore();
