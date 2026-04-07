import type { Part } from '$lib/domain/inventory/part';
import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { PlanningFocusOption } from '$lib/types/ui';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import type { EntityId, ISODateString, ProjectionBucket } from '$lib/types/common';
import {
	addDays,
	compareISODate,
	toDayBucketKey
} from '$lib/utils/dates';

export interface MaterialPlanningSeed {
	focusOptions: PlanningFocusOption[];
	focusPartId: EntityId | null;
	focusPart: Part | null;
	scenario: Scenario | null;
	projectedDemandEntries: DemandProjectionEntry[];
}

interface MaterialPlanningSeedOptions {
	defaultDailyCapacity?: number;
	defaultBuildLeadTimeDays?: number;
	minimumHorizonDays?: number;
}

interface CachedSeedBlueprint {
	focusPartId: EntityId;
	scenario: Scenario;
	projectedDemandEntries: DemandProjectionEntry[];
}

const focusOptionsCache = new WeakMap<CommittedDataFoundation, PlanningFocusOption[]>();
const seedCache = new WeakMap<CommittedDataFoundation, Map<string, CachedSeedBlueprint>>();

function unique<TValue>(values: TValue[]): TValue[] {
	return [...new Set(values)];
}

function cloneScenario(scenario: Scenario): Scenario {
	return JSON.parse(JSON.stringify(scenario)) as Scenario;
}

function cloneProjectedDemandEntries(
	entries: DemandProjectionEntry[]
): DemandProjectionEntry[] {
	return JSON.parse(JSON.stringify(entries)) as DemandProjectionEntry[];
}

function buildDailyBuckets(startDate: ISODateString, dayCount: number): ProjectionBucket[] {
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

function buildFocusOptions(foundation: CommittedDataFoundation): PlanningFocusOption[] {
	const cached = focusOptionsCache.get(foundation);

	if (cached) {
		return cached.map((option) => ({ ...option }));
	}

	const bomByParentId = new Map(foundation.boms.map((bom) => [bom.parentPartId, bom]));

	const computed = foundation.parts
		.filter((part) => part.type === 'finished-good')
		.sort((left, right) => left.sku.localeCompare(right.sku))
		.map((part) => ({
			id: part.id,
			sku: part.sku,
			name: part.name,
			componentCount: bomByParentId.get(part.id)?.lines.length ?? 0,
			openSalesLineCount: foundation.salesOrders.reduce(
				(total, salesOrder) =>
					total + salesOrder.lines.filter((line) => line.partId === part.id).length,
				0
			)
		}));

	focusOptionsCache.set(foundation, computed);

	return computed.map((option) => ({ ...option }));
}

function determineScenarioEndDate(
	foundation: CommittedDataFoundation,
	focusPart: Part,
	minimumHorizonDays: number,
	generatedDate: ISODateString
): ISODateString {
	const bom = foundation.boms.find((candidate) => candidate.parentPartId === focusPart.id) ?? null;
	const componentPartIds = unique(bom?.lines.map((line) => line.componentPartId) ?? []);
	const relevantDates = [
		...foundation.salesOrders.flatMap((salesOrder) =>
			salesOrder.lines.filter((line) => line.partId === focusPart.id).map((line) => line.dueDate)
		),
		...foundation.buildOrders
			.filter((buildOrder) => buildOrder.partId === focusPart.id)
			.flatMap((buildOrder) => (buildOrder.plannedFinishDate ? [buildOrder.plannedFinishDate] : [])),
		...foundation.purchaseOrders.flatMap((purchaseOrder) =>
			purchaseOrder.lines
				.filter((line) => componentPartIds.includes(line.partId) && line.requiredReceiptDate)
				.map((line) => line.requiredReceiptDate as ISODateString)
		)
	].sort(compareISODate);
	const minimumEndDate = addDays(generatedDate, minimumHorizonDays - 1);

	return relevantDates.length > 0 && compareISODate(relevantDates[relevantDates.length - 1], minimumEndDate) > 0
		? relevantDates[relevantDates.length - 1]
		: minimumEndDate;
}

export function createMaterialPlanningSeed(
	foundation: CommittedDataFoundation,
	requestedFocusPartId?: EntityId | null,
	options: MaterialPlanningSeedOptions = {}
): MaterialPlanningSeed {
	const focusOptions = buildFocusOptions(foundation);
	const focusPart =
		foundation.parts.find((part) => part.id === requestedFocusPartId && part.type === 'finished-good') ??
		foundation.parts.find((part) => part.type === 'finished-good') ??
		null;

	if (!focusPart) {
		return {
			focusOptions,
			focusPartId: null,
			focusPart: null,
			scenario: null,
			projectedDemandEntries: []
		};
	}

	const cachedSeeds = seedCache.get(foundation) ?? new Map<string, CachedSeedBlueprint>();
	const seedCacheKey = [
		focusPart.id,
		options.defaultDailyCapacity ?? 'default-capacity',
		options.defaultBuildLeadTimeDays ?? 'default-build-lead-time',
		options.minimumHorizonDays ?? 'minimum-horizon-default'
	].join(':');
	const cachedSeed = cachedSeeds.get(seedCacheKey);

	if (cachedSeed) {
		return {
			focusOptions,
			focusPartId: cachedSeed.focusPartId,
			focusPart,
			scenario: cloneScenario(cachedSeed.scenario),
			projectedDemandEntries: cloneProjectedDemandEntries(cachedSeed.projectedDemandEntries)
		};
	}

	const generatedDate = foundation.generatedAt.slice(0, 10) as ISODateString;
	const startDate = generatedDate;
	const endDate = determineScenarioEndDate(
		foundation,
		focusPart,
		options.minimumHorizonDays ?? 180,
		generatedDate
	);
	const dayCount =
		Math.floor(
			(new Date(`${endDate}T00:00:00Z`).getTime() -
				new Date(`${startDate}T00:00:00Z`).getTime()) /
				(24 * 60 * 60 * 1000)
		) + 1;
	const projectionBuckets = buildDailyBuckets(startDate, dayCount);
	const scenario: Scenario = {
		id: `scenario:material:${focusPart.id}`,
		name: `Material Planning ${focusPart.sku}`,
		description: 'Scenario overlay for manual SO projection and material-constrained planning.',
		notes: null,
		layer: 'scenario-plan',
		baseline: {
			focusPartId: focusPart.id,
			generatedAt: foundation.generatedAt
		},
		horizon: {
			startDate,
			endDate: projectionBuckets[projectionBuckets.length - 1]?.endDate ?? endDate,
			lookbackWeeks: 0,
			bucketGranularity: 'day',
			bucketKeys: projectionBuckets.map((bucket) => bucket.key)
		},
		projectionBuckets,
		defaultCapacityUnits: options.defaultDailyCapacity ?? 2,
		capacityOverrides: [],
		capacityAssumptions: projectionBuckets.map((bucket) => ({
			resourceId: `wc:assembly:${focusPart.id}`,
			resourceLabel: `Assembly ${focusPart.sku}`,
			bucketKey: bucket.key,
			availableUnits: options.defaultDailyCapacity ?? 2
		})),
		leadTimeOverrides: [],
		leadTimeAssumptions: [
			{
				subjectType: 'finished-good',
				subjectId: focusPart.id,
				leadTimeDays: focusPart.leadTimeDays ?? options.defaultBuildLeadTimeDays ?? 7,
				source: focusPart.leadTimeDays ? 'committed-data' : 'default'
			}
		],
		scheduleOverrides: [],
		quantityRules: [],
		policyFlags: {
			useCommittedOrdersAsSupply: true,
			allowPastDuePurchaseReleases: false,
			allowSplitBuildOrders: true,
			preserveCommittedOrderDates: true,
			capacitySmoothingHorizonWeeks: null
		},
		createdAt: foundation.generatedAt,
		updatedAt: foundation.generatedAt
	};
	const projectedDemandEntries = projectionBuckets.map((bucket) => ({
		id: `projection:${focusPart.id}:${bucket.key}`,
		scenarioId: scenario.id,
		partId: focusPart.id,
		bucketKey: bucket.key,
		quantity: 0,
		note: 'Manual SO projection'
	}));

	cachedSeeds.set(seedCacheKey, {
		focusPartId: focusPart.id,
		scenario,
		projectedDemandEntries
	});
	seedCache.set(foundation, cachedSeeds);

	return {
		focusOptions,
		focusPartId: focusPart.id,
		focusPart,
		scenario: cloneScenario(scenario),
		projectedDemandEntries: cloneProjectedDemandEntries(projectedDemandEntries)
	};
}
