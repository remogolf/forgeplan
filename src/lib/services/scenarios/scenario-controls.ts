import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { QuantityRuleApplication } from '$lib/domain/planning/rules';
import type {
	CapacityAssumption,
	LeadTimeAssumption,
	Scenario,
	ScenarioCapacityOverride,
	ScenarioLeadTimeOverride,
	ScenarioScheduleOverride,
	ScenarioQuantityRule
} from '$lib/domain/planning/scenario';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type { EntityId, ISODateString, ISODateTimeString, ProjectionBucket, Quantity, DayBucketKey } from '$lib/types/common';
import { addDays, toDayBucketKey } from '$lib/utils/dates';

export interface ScenarioControlValidationIssue {
	key: string;
	message: string;
}

export interface PersistedScenarioState {
	id: string;
	name: string;
	description?: string;
	notes?: string | null;
	layer: Scenario['layer'];
	baseline: Scenario['baseline'];
	horizon: Scenario['horizon'];
	projectionBuckets: Scenario['projectionBuckets'];
	defaultCapacityUnits: Quantity | null;
	capacityOverrides: ScenarioCapacityOverride[];
	leadTimeOverrides: ScenarioLeadTimeOverride[];
	scheduleOverrides: ScenarioScheduleOverride[];
	quantityRules: ScenarioQuantityRule[];
	policyFlags: Scenario['policyFlags'];
	createdAt: ISODateTimeString;
	updatedAt: ISODateTimeString;
	projectedDemandEntries: DemandProjectionEntry[];
}

function deepClone<TValue>(value: TValue): TValue {
	return JSON.parse(JSON.stringify(value)) as TValue;
}

export function cloneScenario(scenario: Scenario): Scenario {
	return deepClone(scenario);
}

export function cloneProjectionEntries(entries: DemandProjectionEntry[]): DemandProjectionEntry[] {
	return deepClone(entries);
}

function unique<TValue>(values: TValue[]): TValue[] {
	return [...new Set(values)];
}

function findFinishedGoodLeadTimeAssumption(
	scenario: Scenario
): LeadTimeAssumption | undefined {
	return scenario.leadTimeAssumptions.find((assumption) => assumption.subjectType === 'finished-good');
}

export function buildDailyBuckets(startDate: ISODateString, dayCount: number): ProjectionBucket[] {
	return Array.from({ length: dayCount }, (_, index) => {
		const bucketDate = addDays(startDate, index);

		return {
			key: toDayBucketKey(bucketDate),
			startDate: bucketDate,
			endDate: bucketDate,
			granularity: 'day'
		} satisfies ProjectionBucket;
	});
}

export function resolveCapacityAssumptions(scenario: Scenario): CapacityAssumption[] {
	const baselineResourceId =
		scenario.capacityAssumptions[0]?.resourceId ??
		`wc:assembly:${scenario.baseline.focusPartId ?? scenario.id}`;
	const baselineResourceLabel =
		scenario.capacityAssumptions[0]?.resourceLabel ??
		`Assembly ${scenario.baseline.focusPartId ?? scenario.id}`;

	return scenario.projectionBuckets.map((bucket) => {
		const override = scenario.capacityOverrides.find(
			(candidate) => candidate.bucketKey === bucket.key
		);

		return {
			resourceId: override?.resourceId ?? baselineResourceId,
			resourceLabel: override?.resourceLabel ?? baselineResourceLabel,
			bucketKey: bucket.key,
			availableUnits: override?.availableUnits ?? scenario.defaultCapacityUnits,
			notes: override?.notes ?? null
		} satisfies CapacityAssumption;
	});
}

export function resolveLeadTimeAssumptions(
	scenario: Scenario,
	baselineScenario?: Scenario | null
): LeadTimeAssumption[] {
	const baselineFinishedGood =
		findFinishedGoodLeadTimeAssumption(baselineScenario ?? scenario) ??
		findFinishedGoodLeadTimeAssumption(scenario);
	const finishedGoodOverride = scenario.leadTimeOverrides.find(
		(override) => override.subjectType === 'finished-good'
	);
	const effectiveFinishedGood = baselineFinishedGood
		? {
				...baselineFinishedGood,
				leadTimeDays: finishedGoodOverride?.leadTimeDays ?? baselineFinishedGood.leadTimeDays,
				source: finishedGoodOverride ? 'manual' : baselineFinishedGood.source
			}
		: null;
	const supplierPartOverrides = scenario.leadTimeOverrides
		.filter(
			(
				override
			): override is ScenarioLeadTimeOverride & {
				subjectType: 'supplier-part';
				leadTimeDays: number;
			} => override.subjectType === 'supplier-part' && override.leadTimeDays !== null
		)
		.map(
			(override) =>
				({
					subjectType: 'supplier-part',
					subjectId: override.subjectId,
					leadTimeDays: override.leadTimeDays,
					source: 'manual'
				}) satisfies LeadTimeAssumption
		);

	return [effectiveFinishedGood, ...supplierPartOverrides].filter(
		(value): value is LeadTimeAssumption => Boolean(value)
	);
}

export function applyScenarioDerivedAssumptions(
	scenario: Scenario,
	baselineScenario?: Scenario | null
): Scenario {
	return {
		...scenario,
		capacityAssumptions: resolveCapacityAssumptions(scenario),
		leadTimeAssumptions: resolveLeadTimeAssumptions(scenario, baselineScenario)
	};
}

export function rebuildScenarioHorizon(
	scenario: Scenario,
	dayCount: number,
	lookbackDays: number = 0
): Scenario {
	const anchorDate = scenario.baseline.generatedAt?.slice(0, 10) as ISODateString;
	const effectiveStartDate = addDays(anchorDate, -lookbackDays);
	const totalDayCount = dayCount + lookbackDays;
	const projectionBuckets = buildDailyBuckets(effectiveStartDate, totalDayCount);
	const bucketKeys = projectionBuckets.map((b) => b.key);

	const nextScenario: Scenario = {
		...scenario,
		horizon: {
			...scenario.horizon,
			startDate: effectiveStartDate,
			endDate: projectionBuckets[projectionBuckets.length - 1].endDate,
			lookbackWeeks: 0,
			bucketKeys
		},
		projectionBuckets,
		// Filter overrides to stay within new horizon
		capacityOverrides: scenario.capacityOverrides.filter((ov) => bucketKeys.includes(ov.bucketKey))
	};

	return applyScenarioDerivedAssumptions(nextScenario);
}

export function rebuildProjectedDemandEntries(
	scenario: Scenario,
	existingEntries: DemandProjectionEntry[]
): DemandProjectionEntry[] {
	const entryByBucketKey = new Map(existingEntries.map((e) => [e.bucketKey, e]));

	return scenario.projectionBuckets.map((bucket) => {
		const existing = entryByBucketKey.get(bucket.key);
		if (existing) {
			return { ...existing };
		}

		return {
			id: `projection:${scenario.baseline.focusPartId ?? 'unknown'}:${bucket.key}`,
			scenarioId: scenario.id,
			partId: scenario.baseline.focusPartId ?? 'unknown',
			bucketKey: bucket.key,
			quantity: 0,
			note: 'Manual SO projection'
		};
	});
}

export function upsertCapacityOverride(
	overrides: ScenarioCapacityOverride[],
	override: ScenarioCapacityOverride
): ScenarioCapacityOverride[] {
	return [
		...overrides.filter((candidate) => candidate.bucketKey !== override.bucketKey),
		override
	].sort((left, right) => left.bucketKey.localeCompare(right.bucketKey));
}

export function removeCapacityOverride(
	overrides: ScenarioCapacityOverride[],
	bucketKey: DayBucketKey
): ScenarioCapacityOverride[] {
	return overrides.filter((candidate) => candidate.bucketKey !== bucketKey);
}

export function upsertLeadTimeOverride(
	overrides: ScenarioLeadTimeOverride[],
	override: ScenarioLeadTimeOverride
): ScenarioLeadTimeOverride[] {
	return [
		...overrides.filter(
			(candidate) =>
				!(candidate.subjectType === override.subjectType && candidate.subjectId === override.subjectId)
		),
		override
	].sort((left, right) => left.subjectId.localeCompare(right.subjectId));
}

export function removeLeadTimeOverride(
	overrides: ScenarioLeadTimeOverride[],
	subjectType: ScenarioLeadTimeOverride['subjectType'],
	subjectId: EntityId
): ScenarioLeadTimeOverride[] {
	return overrides.filter(
		(candidate) => !(candidate.subjectType === subjectType && candidate.subjectId === subjectId)
	);
}

export function upsertScheduleOverride(
	overrides: ScenarioScheduleOverride[],
	override: ScenarioScheduleOverride
): ScenarioScheduleOverride[] {
	return [
		...overrides.filter(
			(candidate) =>
				!(candidate.entityType === override.entityType && candidate.entityId === override.entityId)
		),
		override
	].sort((left, right) =>
		`${left.entityType}:${left.entityId}`.localeCompare(`${right.entityType}:${right.entityId}`)
	);
}

export function removeScheduleOverride(
	overrides: ScenarioScheduleOverride[],
	entityType: ScenarioScheduleOverride['entityType'],
	entityId: EntityId
): ScenarioScheduleOverride[] {
	return overrides.filter(
		(candidate) => !(candidate.entityType === entityType && candidate.entityId === entityId)
	);
}

export function upsertQuantityRule(
	rules: ScenarioQuantityRule[],
	rule: ScenarioQuantityRule
): ScenarioQuantityRule[] {
	const normalizedRule = {
		partId: rule.partId,
		minimumOrderQuantity: rule.minimumOrderQuantity ?? null,
		orderMultiple: rule.orderMultiple ?? null,
		lotSize: rule.lotSize ?? null
	};

	if (
		normalizedRule.minimumOrderQuantity === null &&
		normalizedRule.orderMultiple === null &&
		normalizedRule.lotSize === null
	) {
		return rules.filter((candidate) => candidate.partId !== rule.partId);
	}

	return [
		...rules.filter((candidate) => candidate.partId !== rule.partId),
		normalizedRule
	].sort((left, right) => left.partId.localeCompare(right.partId));
}

export function findQuantityRuleApplicationLabels(
	applications: QuantityRuleApplication[]
): string[] {
	return applications.map((application) => {
		switch (application.code) {
			case 'minimum-order-quantity':
				return `MOQ ${application.configuredValue}`;
			case 'order-multiple':
				return `Multiple ${application.configuredValue}`;
			case 'lot-size':
				return `Lot size ${application.configuredValue}`;
		}
	});
}

export function resolveLeadTimesForScenario(input: {
	scenario: Scenario;
	baselineLeadTimes: LeadTimeInfo[];
	supplierParts: SupplierPart[];
}): LeadTimeInfo[] {
	const baselineBySupplierPartId = new Map(
		input.baselineLeadTimes.map((leadTime) => [leadTime.supplierPartId, leadTime])
	);
	const supplierPartById = new Map(
		input.supplierParts.map((supplierPart) => [supplierPart.id, supplierPart])
	);
	const overriddenIds = new Set(
		input.scenario.leadTimeOverrides
			.filter((override) => override.subjectType === 'supplier-part')
			.map((override) => override.subjectId)
	);
	const resolvedLeadTimes = input.baselineLeadTimes
		.filter((leadTime) => !overriddenIds.has(leadTime.supplierPartId))
		.map((leadTime) => deepClone(leadTime));

	for (const override of input.scenario.leadTimeOverrides.filter(
		(candidate) => candidate.subjectType === 'supplier-part'
	)) {
		const baselineLeadTime = baselineBySupplierPartId.get(override.subjectId);
		const supplierPart = supplierPartById.get(override.subjectId);

		if (override.leadTimeDays === null) {
			if (baselineLeadTime) {
				resolvedLeadTimes.push(deepClone(baselineLeadTime));
			}

			continue;
		}

		resolvedLeadTimes.push({
			id: baselineLeadTime?.id ?? `lead-time-override:${override.subjectId}`,
			partId: override.partId ?? baselineLeadTime?.partId ?? supplierPart?.partId ?? 'unknown',
			supplierPartId: override.subjectId,
			supplierId: override.supplierId ?? baselineLeadTime?.supplierId ?? supplierPart?.supplierId ?? 'unknown',
			leadTimeDays: override.leadTimeDays,
			rawValue: baselineLeadTime?.rawValue ?? null,
			units: baselineLeadTime?.units ?? 'days',
			templateId: baselineLeadTime?.templateId ?? null,
			templateName: baselineLeadTime?.templateName ?? null,
			sourceType: baselineLeadTime?.sourceType ?? 'unknown',
			isValid: true,
			isAmbiguous: false,
			ambiguityReason: null,
			sourceTrace: baselineLeadTime?.sourceTrace ?? supplierPart?.sourceTrace ?? {
				system: 'inventree',
				recordType: 'supplier-part',
				recordId: 0
			}
		});
	}

	return resolvedLeadTimes.sort((left, right) => left.supplierPartId.localeCompare(right.supplierPartId));
}

export function createPersistedScenarioState(input: {
	scenario: Scenario;
	projectedDemandEntries: DemandProjectionEntry[];
}): PersistedScenarioState {
	return {
		id: input.scenario.id,
		name: input.scenario.name,
		description: input.scenario.description,
		notes: input.scenario.notes ?? null,
		layer: input.scenario.layer,
		baseline: input.scenario.baseline,
		horizon: deepClone(input.scenario.horizon),
		projectionBuckets: deepClone(input.scenario.projectionBuckets),
		defaultCapacityUnits: input.scenario.defaultCapacityUnits,
		capacityOverrides: deepClone(input.scenario.capacityOverrides),
		leadTimeOverrides: deepClone(input.scenario.leadTimeOverrides),
		scheduleOverrides: deepClone(input.scenario.scheduleOverrides),
		quantityRules: deepClone(input.scenario.quantityRules),
		policyFlags: deepClone(input.scenario.policyFlags),
		createdAt: input.scenario.createdAt,
		updatedAt: input.scenario.updatedAt,
		projectedDemandEntries: cloneProjectionEntries(input.projectedDemandEntries)
	};
}

export function hydrateScenarioFromPersistedState(input: {
	baselineScenario: Scenario;
	persistedState: PersistedScenarioState;
}): Scenario {
	const hydratedScenario: Scenario = {
		...cloneScenario(input.baselineScenario),
		id: input.persistedState.id,
		name: input.persistedState.name,
		description: input.persistedState.description,
		notes: input.persistedState.notes ?? null,
		baseline: input.persistedState.baseline,
		horizon: deepClone(input.persistedState.horizon),
		projectionBuckets: deepClone(input.persistedState.projectionBuckets),
		defaultCapacityUnits: input.persistedState.defaultCapacityUnits,
		capacityOverrides: deepClone(input.persistedState.capacityOverrides),
		leadTimeOverrides: deepClone(input.persistedState.leadTimeOverrides),
		scheduleOverrides: deepClone(input.persistedState.scheduleOverrides ?? []),
		quantityRules: deepClone(input.persistedState.quantityRules),
		policyFlags: deepClone(input.persistedState.policyFlags),
		createdAt: input.persistedState.createdAt,
		updatedAt: input.persistedState.updatedAt
	};

	return applyScenarioDerivedAssumptions(hydratedScenario, input.baselineScenario);
}

export function createScenarioFingerprint(input: {
	scenario: Scenario;
	projectedDemandEntries: DemandProjectionEntry[];
}): string {
	return JSON.stringify(createPersistedScenarioState(input));
}

export function createDraftScenarioId(baseId: string): string {
	return `${baseId}:draft`;
}

export function createDuplicatedScenarioMetadata(scenario: Scenario): Pick<
	Scenario,
	'id' | 'name' | 'createdAt' | 'updatedAt'
> {
	const timestamp = new Date().toISOString();

	return {
		id: `${scenario.id}:copy:${timestamp}`,
		name: `${scenario.name} Copy`,
		createdAt: timestamp,
		updatedAt: timestamp
	};
}

export function validateOptionalWholeNumber(
	rawValue: string,
	options: {
		key: string;
		label: string;
		allowZero?: boolean;
	}
): { value: number | null; issue: ScenarioControlValidationIssue | null } {
	const trimmedValue = rawValue.trim();

	if (trimmedValue === '') {
		return {
			value: null,
			issue: null
		};
	}

	const parsedValue = Number(trimmedValue);
	const minimumValue = options.allowZero ? 0 : 1;

	if (!Number.isInteger(parsedValue) || parsedValue < minimumValue) {
		return {
			value: null,
			issue: {
				key: options.key,
				message: `${options.label} must be ${options.allowZero ? 'zero or a positive' : 'a positive'} whole number.`
			}
		};
	}

	return {
		value: parsedValue,
		issue: null
	};
}

export function collectScenarioPartIds(
	projectionEntries: DemandProjectionEntry[],
	quantityRules: ScenarioQuantityRule[],
	supplierParts: SupplierPart[]
): EntityId[] {
	return unique([
		...projectionEntries.map((entry) => entry.partId),
		...quantityRules.map((rule) => rule.partId),
		...supplierParts.map((supplierPart) => supplierPart.partId)
	]).sort((left, right) => left.localeCompare(right));
}
