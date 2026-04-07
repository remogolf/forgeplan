import type { BOM } from '$lib/domain/inventory/bom';
import type { Part } from '$lib/domain/inventory/part';
import type { Scenario, ScenarioLeadTimeOverride, ScenarioQuantityRule } from '$lib/domain/planning/scenario';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type { SavedScenarioSummary } from '$lib/services/scenarios/persistence';
import { resolveLeadTimesForScenario } from '$lib/services/scenarios/scenario-controls';
import type { ScenarioStoreState } from '$lib/stores/scenario.store';
import type { EntityId, ISODateTimeString, Quantity, DayBucketKey } from '$lib/types/common';

export interface ScenarioHeaderViewModel {
	id: string | null;
	name: string;
	description: string;
	notes: string;
	hasUnsavedChanges: boolean;
	lastSavedAt: ISODateTimeString | null;
	baselineGeneratedAt: ISODateTimeString | null;
	baselineMismatchMessage: string | null;
	savedScenarioCount: number;
}

export interface CapacityControlRowViewModel {
	bucketKey: DayBucketKey;
	startDate: string;
	endDate: string;
	baselineUnits: number | null;
	overrideUnits: number | null;
	effectiveUnits: number | null;
	isOverridden: boolean;
	errorMessage: string | null;
}

export interface LeadTimeControlRowViewModel {
	subjectType: 'finished-good' | 'supplier-part';
	subjectId: EntityId;
	label: string;
	partLabel?: string | null;
	supplierLabel?: string | null;
	baselineDays: number | null;
	overrideDays: number | null;
	effectiveDays: number | null;
	isOverridden: boolean;
	isBaselineMissing: boolean;
	errorMessage: string | null;
}

export interface QuantityRuleRowViewModel {
	partId: EntityId;
	partLabel: string;
	baselineMinimumOrderQuantity: Quantity | null;
	overrideMinimumOrderQuantity: Quantity | null;
	effectiveMinimumOrderQuantity: Quantity | null;
	baselineOrderMultiple: Quantity | null;
	overrideOrderMultiple: Quantity | null;
	effectiveOrderMultiple: Quantity | null;
	baselineLotSize: Quantity | null;
	overrideLotSize: Quantity | null;
	effectiveLotSize: Quantity | null;
	isOverridden: boolean;
	errorMessages: string[];
}

export interface ScenarioPersistenceViewModel {
	currentScenarioId: string | null;
	canSave: boolean;
	hasUnsavedChanges: boolean;
	savedScenarios: SavedScenarioSummary[];
}

export interface PlanningControlsViewModel {
	header: ScenarioHeaderViewModel;
	horizon: {
		weekCount: number | null;
		lookbackWeeks: number | null;
		isOverridden: boolean;
		errorMessage: string | null;
		lookbackErrorMessage: string | null;
	};
	capacity: {
		baselineDefaultUnits: number | null;
		currentDefaultUnits: number | null;
		isDefaultOverridden: boolean;
		errorMessage: string | null;
		rows: CapacityControlRowViewModel[];
	};
	leadTimes: {
		rows: LeadTimeControlRowViewModel[];
	};
	quantityRules: {
		rows: QuantityRuleRowViewModel[];
	};
	policyFlags: {
		capacitySmoothingHorizonWeeks: number | null;
		errorMessage: string | null;
	};
	persistence: ScenarioPersistenceViewModel;
}

function partLabel(partById: Map<EntityId, Part>, partId: EntityId): string {
	const part = partById.get(partId);
	return part ? `${part.sku} ${part.name}` : partId;
}

function findValidationMessage(state: ScenarioStoreState, key: string): string | null {
	return state.validationIssues.find((issue) => issue.key === key)?.message ?? null;
}

function ruleValue(
	rule: ScenarioQuantityRule | undefined,
	field: keyof Pick<ScenarioQuantityRule, 'minimumOrderQuantity' | 'orderMultiple' | 'lotSize'>
): number | null {
	return rule?.[field] ?? null;
}

function findOverride(
	overrides: ScenarioLeadTimeOverride[],
	subjectType: ScenarioLeadTimeOverride['subjectType'],
	subjectId: EntityId
): ScenarioLeadTimeOverride | undefined {
	return overrides.find(
		(override) => override.subjectType === subjectType && override.subjectId === subjectId
	);
}

export function buildPlanningControlsViewModel(input: {
	baselineScenario: Scenario | null;
	currentScenario: Scenario | null;
	baselineLeadTimes: LeadTimeInfo[];
	supplierParts: SupplierPart[];
	parts: Part[];
	boms: BOM[];
	state: ScenarioStoreState;
}): PlanningControlsViewModel {
	const partById = new Map(input.parts.map((part) => [part.id, part]));
	const focusPartId =
		input.currentScenario?.baseline.focusPartId ?? input.baselineScenario?.baseline.focusPartId ?? null;
	const focusBom = input.boms.find((bom) => bom.parentPartId === focusPartId) ?? null;
	const relevantComponentPartIds = new Set(focusBom?.lines.map((line) => line.componentPartId) ?? []);
	const relevantSupplierParts = input.supplierParts
		.filter((supplierPart) => relevantComponentPartIds.has(supplierPart.partId))
		.sort((left, right) =>
			`${left.supplierName ?? ''}:${left.sku}`.localeCompare(`${right.supplierName ?? ''}:${right.sku}`)
		);
	const relevantSupplierPartIds = new Set(relevantSupplierParts.map((supplierPart) => supplierPart.id));
	const relevantBaselineLeadTimes = input.baselineLeadTimes.filter((leadTime) =>
		relevantSupplierPartIds.has(leadTime.supplierPartId)
	);
	const effectiveLeadTimes =
		input.currentScenario === null
			? relevantBaselineLeadTimes
			: resolveLeadTimesForScenario({
					scenario: input.currentScenario,
					baselineLeadTimes: relevantBaselineLeadTimes,
					supplierParts: relevantSupplierParts
				});
	const baselineDefaultUnits = input.baselineScenario?.defaultCapacityUnits ?? null;
	const currentDefaultUnits = input.currentScenario?.defaultCapacityUnits ?? null;
	const baselineFinishedGoodLeadTime =
		input.baselineScenario?.leadTimeAssumptions.find(
			(assumption) => assumption.subjectType === 'finished-good' && assumption.subjectId === focusPartId
		)?.leadTimeDays ?? null;
	const currentFinishedGoodOverride =
		input.currentScenario && focusPartId
			? findOverride(input.currentScenario.leadTimeOverrides, 'finished-good', focusPartId)
			: undefined;
	const currentFinishedGoodLeadTime =
		input.currentScenario?.leadTimeAssumptions.find(
			(assumption) => assumption.subjectType === 'finished-good' && assumption.subjectId === focusPartId
		)?.leadTimeDays ?? baselineFinishedGoodLeadTime;
	const savedScenarios = input.state.savedScenarios.filter(
		(savedScenario) => savedScenario.focusPartId === focusPartId
	);
	const quantityRulePartIds = new Set<EntityId>([
		...Array.from(relevantComponentPartIds),
		...(input.baselineScenario?.quantityRules.map((rule) => rule.partId) ?? []),
		...(input.currentScenario?.quantityRules.map((rule) => rule.partId) ?? [])
	]);

	const currentLookback = input.currentScenario?.horizon.lookbackWeeks ?? 0;
	const baselineLookback = input.baselineScenario?.horizon.lookbackWeeks ?? 0;
	const totalWeekCount = input.currentScenario?.projectionBuckets.length ?? null;
	const currentWeekCount = totalWeekCount !== null ? totalWeekCount - currentLookback : null;
	const baselineTotalWeekCount = input.baselineScenario?.projectionBuckets.length ?? null;
	const baselineWeekCount = baselineTotalWeekCount !== null ? baselineTotalWeekCount - baselineLookback : null;

	return {
		header: {
			id: input.currentScenario?.id ?? null,
			name: input.currentScenario?.name ?? '',
			description: input.currentScenario?.description ?? '',
			notes: input.currentScenario?.notes ?? '',
			hasUnsavedChanges: input.state.hasUnsavedChanges,
			lastSavedAt: input.state.lastSavedAt,
			baselineGeneratedAt: input.currentScenario?.baseline.generatedAt ?? null,
			baselineMismatchMessage: input.state.baselineMismatchMessage,
			savedScenarioCount: savedScenarios.length
		},
		horizon: {
			weekCount: currentWeekCount,
			lookbackWeeks: currentLookback,
			isOverridden: currentWeekCount !== baselineWeekCount || currentLookback !== baselineLookback,
			errorMessage: findValidationMessage(input.state, 'horizon:weeks'),
			lookbackErrorMessage: findValidationMessage(input.state, 'horizon:lookback')
		},
		capacity: {
			baselineDefaultUnits,
			currentDefaultUnits,
			isDefaultOverridden:
				input.currentScenario !== null && currentDefaultUnits !== baselineDefaultUnits,
			errorMessage: findValidationMessage(input.state, 'capacity:default'),
			rows:
				input.currentScenario?.projectionBuckets.map((bucket) => {
					const baselineUnits =
						input.baselineScenario?.capacityAssumptions.find(
							(assumption) => assumption.bucketKey === bucket.key
						)?.availableUnits ?? baselineDefaultUnits;
					const override = input.currentScenario?.capacityOverrides.find(
						(candidate) => candidate.bucketKey === bucket.key
					);
					const effectiveUnits =
						input.currentScenario?.capacityAssumptions.find(
							(assumption) => assumption.bucketKey === bucket.key
						)?.availableUnits ?? currentDefaultUnits;

					return {
						bucketKey: bucket.key,
						startDate: bucket.startDate,
						endDate: bucket.endDate,
						baselineUnits,
						overrideUnits: override?.availableUnits ?? null,
						effectiveUnits,
						isOverridden: Boolean(override),
						errorMessage: findValidationMessage(input.state, `capacity:${bucket.key}`)
					};
				}) ?? []
		},
		leadTimes: {
			rows: [
				{
					subjectType: 'finished-good',
					subjectId: focusPartId ?? 'finished-good',
					label: focusPartId ? partLabel(partById, focusPartId) : 'Finished good',
					partLabel: focusPartId ? partLabel(partById, focusPartId) : null,
					supplierLabel: null,
					baselineDays: baselineFinishedGoodLeadTime,
					overrideDays: currentFinishedGoodOverride?.leadTimeDays ?? null,
					effectiveDays: currentFinishedGoodLeadTime,
					isOverridden: Boolean(currentFinishedGoodOverride),
					isBaselineMissing: baselineFinishedGoodLeadTime === null,
					errorMessage:
						focusPartId === null
							? null
							: findValidationMessage(input.state, `lead-time:finished-good:${focusPartId}`)
				},
				...relevantSupplierParts.map((supplierPart) => {
					const baselineLeadTime =
						relevantBaselineLeadTimes.find(
							(leadTime) => leadTime.supplierPartId === supplierPart.id && leadTime.isValid
						)?.leadTimeDays ?? null;
					const override = input.currentScenario
						? findOverride(input.currentScenario.leadTimeOverrides, 'supplier-part', supplierPart.id)
						: undefined;
					const effectiveLeadTime =
						effectiveLeadTimes.find((leadTime) => leadTime.supplierPartId === supplierPart.id)
							?.leadTimeDays ?? baselineLeadTime;

					return {
						subjectType: 'supplier-part' as const,
						subjectId: supplierPart.id,
						label: supplierPart.sku,
						partLabel: partLabel(partById, supplierPart.partId),
						supplierLabel: supplierPart.supplierName ?? 'Unassigned supplier',
						baselineDays: baselineLeadTime,
						overrideDays: override?.leadTimeDays ?? null,
						effectiveDays: effectiveLeadTime,
						isOverridden: Boolean(override),
						isBaselineMissing: baselineLeadTime === null,
						errorMessage: findValidationMessage(
							input.state,
							`lead-time:supplier-part:${supplierPart.id}`
						)
					};
				})
			]
		},
		quantityRules: {
			rows: Array.from(quantityRulePartIds)
				.sort((left, right) => partLabel(partById, left).localeCompare(partLabel(partById, right)))
				.map((partId) => {
					const baselineRule = input.baselineScenario?.quantityRules.find(
						(rule) => rule.partId === partId
					);
					const currentRule = input.currentScenario?.quantityRules.find(
						(rule) => rule.partId === partId
					);
					const errorMessages = input.state.validationIssues
						.filter((issue) => issue.key.startsWith(`quantity-rule:${partId}:`))
						.map((issue) => issue.message);

					return {
						partId,
						partLabel: partLabel(partById, partId),
						baselineMinimumOrderQuantity: ruleValue(baselineRule, 'minimumOrderQuantity'),
						overrideMinimumOrderQuantity:
							currentRule && ruleValue(currentRule, 'minimumOrderQuantity') !== ruleValue(baselineRule, 'minimumOrderQuantity')
								? ruleValue(currentRule, 'minimumOrderQuantity')
								: null,
						effectiveMinimumOrderQuantity: ruleValue(currentRule, 'minimumOrderQuantity'),
						baselineOrderMultiple: ruleValue(baselineRule, 'orderMultiple'),
						overrideOrderMultiple:
							currentRule && ruleValue(currentRule, 'orderMultiple') !== ruleValue(baselineRule, 'orderMultiple')
								? ruleValue(currentRule, 'orderMultiple')
								: null,
						effectiveOrderMultiple: ruleValue(currentRule, 'orderMultiple'),
						baselineLotSize: ruleValue(baselineRule, 'lotSize'),
						overrideLotSize:
							currentRule && ruleValue(currentRule, 'lotSize') !== ruleValue(baselineRule, 'lotSize')
								? ruleValue(currentRule, 'lotSize')
								: null,
						effectiveLotSize: ruleValue(currentRule, 'lotSize'),
						isOverridden: JSON.stringify(baselineRule ?? null) !== JSON.stringify(currentRule ?? null),
						errorMessages
					};
				})
		},
		persistence: {
			currentScenarioId: input.currentScenario?.id ?? null,
			canSave: input.currentScenario !== null,
			hasUnsavedChanges: input.state.hasUnsavedChanges,
			savedScenarios
		},
		policyFlags: {
			capacitySmoothingHorizonWeeks:
				input.currentScenario?.policyFlags.capacitySmoothingHorizonWeeks ?? null,
			errorMessage: findValidationMessage(input.state, 'policyFlag:capacitySmoothingHorizonWeeks')
		}
	};
}
