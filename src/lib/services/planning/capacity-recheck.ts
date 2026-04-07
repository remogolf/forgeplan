import type {
	BOPlan,
	BOPlanRecommendation,
	BuildCapacityAllocation
} from '$lib/domain/planning/bo-plan';
import type { Scenario } from '$lib/domain/planning/scenario';
import type {
	CapacityStatus,
	DelayReasonCode,
	EntityId,
	FeasibilityStatus,
	ISODateString
} from '$lib/types/common';
import { addDays, compareISODate, differenceInDays } from '$lib/utils/dates';

export interface CapacityRecheckInput {
	scenario: Scenario;
	buildPlans: BOPlan[];
}

export interface CapacityRecheckOutput {
	buildPlans: BOPlan[];
}

interface CapacityBucketPool {
	resourceId: EntityId;
	remainingUnits: number;
}

interface RecheckCandidate {
	recommendation: BOPlanRecommendation;
	earliestStartDate: ISODateString;
	earliestFinishDate: ISODateString;
	durationDays: number;
	eligibleResourceIds: EntityId[];
}

function unique<TValue>(values: TValue[]): TValue[] {
	return [...new Set(values)];
}

function combineDelayReasons(
	...groups: Array<Array<Exclude<DelayReasonCode, 'none'>> | null | undefined>
): Array<Exclude<DelayReasonCode, 'none'>> {
	return [...new Set(groups.flat().filter((value): value is Exclude<DelayReasonCode, 'none'> => Boolean(value)))];
}

function rankDelayReason(
	delayReasons: Array<Exclude<DelayReasonCode, 'none'>>
): Exclude<DelayReasonCode, 'none'> | null {
	const priority: Exclude<DelayReasonCode, 'none'>[] = [
		'missing-bom-data',
		'missing-supplier-part',
		'missing-supplier-lead-time',
		'late-po-release',
		'late-committed-po',
		'material-arrival-delay',
		'component-shortage',
		'bo-capacity-constraint',
		'fg-shortage',
		'bo-lead-time',
		'supplier-lead-time',
		'manual-review'
	];

	for (const candidate of priority) {
		if (delayReasons.includes(candidate)) {
			return candidate;
		}
	}

	return delayReasons[0] ?? null;
}

function findFirstEligibleBucketIndex(
	orderedBuckets: Scenario['projectionBuckets'],
	date: ISODateString
): number {
	const matchedIndex = orderedBuckets.findIndex(
		(bucket) => compareISODate(date, bucket.endDate) <= 0
	);

	return matchedIndex >= 0 ? matchedIndex : orderedBuckets.length;
}

function deriveCapacityStatus(
	recommendation: BOPlanRecommendation,
	completed: boolean,
	capacityRecheckDelayed: boolean
): CapacityStatus {
	if (!completed || recommendation.capacityStatus === 'over-capacity') {
		return 'over-capacity';
	}

	if (recommendation.capacityStatus === 'deferred' || capacityRecheckDelayed) {
		return 'deferred';
	}

	return 'within-capacity';
}

function deriveFeasibilityStatus(
	recommendation: BOPlanRecommendation,
	delayReasons: Array<Exclude<DelayReasonCode, 'none'>>,
	completed: boolean
): FeasibilityStatus {
	if (!completed || recommendation.feasibilityStatus === 'infeasible') {
		return 'infeasible';
	}

	return delayReasons.length > 0 ? 'at-risk' : 'feasible';
}

function createCandidate(
	recommendation: BOPlanRecommendation,
	allResourceIds: EntityId[]
): RecheckCandidate | null {
	if (
		!recommendation.materialFeasible ||
		!recommendation.plannedStartDate ||
		!recommendation.plannedFinishDate ||
		recommendation.requestedQuantity <= 0
	) {
		return null;
	}

	const durationDays =
		recommendation.capacityPlannedStartDate && recommendation.capacityPlannedFinishDate
			? differenceInDays(
					recommendation.capacityPlannedStartDate,
					recommendation.capacityPlannedFinishDate
				)
			: differenceInDays(recommendation.plannedStartDate, recommendation.plannedFinishDate);
	const eligibleResourceIds =
		unique(recommendation.allocations.map((allocation) => allocation.resourceId)).length > 0
			? unique(recommendation.allocations.map((allocation) => allocation.resourceId))
			: allResourceIds;

	return {
		recommendation,
		earliestStartDate: recommendation.plannedStartDate,
		earliestFinishDate: addDays(recommendation.plannedStartDate, durationDays),
		durationDays,
		eligibleResourceIds
	};
}

function reallocateRecommendation(
	candidate: RecheckCandidate,
	orderedBuckets: Scenario['projectionBuckets'],
	capacityByBucket: Map<string, CapacityBucketPool[]>
): BOPlanRecommendation {
	const earliestBucketIndex = findFirstEligibleBucketIndex(
		orderedBuckets,
		candidate.earliestFinishDate
	);
	let remainingQuantity = candidate.recommendation.requestedQuantity;
	const allocations: BuildCapacityAllocation[] = [];

	for (let bucketIndex = earliestBucketIndex; bucketIndex < orderedBuckets.length; bucketIndex += 1) {
		const bucket = orderedBuckets[bucketIndex];
		const capacityPools = capacityByBucket.get(bucket.key) ?? [];

		for (const capacityPool of capacityPools) {
			if (
				remainingQuantity <= 0 ||
				capacityPool.remainingUnits <= 0 ||
				!candidate.eligibleResourceIds.includes(capacityPool.resourceId)
			) {
				continue;
			}

			const allocatedQuantity = Math.min(capacityPool.remainingUnits, remainingQuantity);

			capacityPool.remainingUnits -= allocatedQuantity;
			remainingQuantity -= allocatedQuantity;
			allocations.push({
				resourceId: capacityPool.resourceId,
				bucketKey: bucket.key,
				requestedQuantity: candidate.recommendation.requestedQuantity,
				allocatedQuantity,
				status:
					compareISODate(bucket.endDate, candidate.earliestFinishDate) <= 0
						? 'within-capacity'
						: 'deferred'
			});
		}

		if (remainingQuantity <= 0) {
			break;
		}
	}

	const completed = remainingQuantity <= 0;
	const lastAllocation = allocations[allocations.length - 1];
	const finalFinishDate = completed && lastAllocation
		? orderedBuckets.find((bucket) => bucket.key === lastAllocation.bucketKey)?.endDate ?? null
		: null;
	const finalStartDate =
		completed && finalFinishDate
			? addDays(finalFinishDate, -candidate.durationDays)
			: null;
	const capacityRecheckDelayed =
		!completed ||
		(finalFinishDate !== null &&
			compareISODate(finalFinishDate, candidate.earliestFinishDate) > 0);
	const delayReasons = combineDelayReasons(
		candidate.recommendation.delayReasons,
		capacityRecheckDelayed ? ['bo-capacity-constraint'] : undefined
	);

	return {
		...candidate.recommendation,
		plannedStartDate: finalStartDate,
		plannedFinishDate: finalFinishDate,
		capacityStatus: deriveCapacityStatus(candidate.recommendation, completed, capacityRecheckDelayed),
		feasibilityStatus: deriveFeasibilityStatus(candidate.recommendation, delayReasons, completed),
		delayReason: rankDelayReason(delayReasons),
		delayReasons,
		allocations
	};
}

export function recheckBuildCapacityAfterMaterial(
	input: CapacityRecheckInput
): CapacityRecheckOutput {
	const orderedBuckets = input.scenario.projectionBuckets
		.slice()
		.sort((left, right) => compareISODate(left.startDate, right.startDate));

	if (orderedBuckets.length === 0) {
		return { buildPlans: input.buildPlans };
	}

	const allResourceIds = unique(
		input.scenario.capacityAssumptions.map((assumption) => assumption.resourceId)
	);
	const capacityByBucket = new Map(
		orderedBuckets.map((bucket) => {
			const capacities = input.scenario.capacityAssumptions
				.filter((assumption) => assumption.bucketKey === bucket.key)
				.map((assumption) => ({
					resourceId: assumption.resourceId,
					remainingUnits: assumption.availableUnits ?? 0
				}));

			return [bucket.key, capacities];
		})
	);
	const candidates = input.buildPlans
		.flatMap((buildPlan) =>
			buildPlan.recommendations.map((recommendation) => createCandidate(recommendation, allResourceIds))
		)
		.filter((candidate): candidate is RecheckCandidate => Boolean(candidate))
		.sort((left, right) => {
			const finishComparison = compareISODate(left.earliestFinishDate, right.earliestFinishDate);

			if (finishComparison !== 0) {
				return finishComparison;
			}

			const requestComparison = compareISODate(
				left.recommendation.requestedFinishDate,
				right.recommendation.requestedFinishDate
			);

			if (requestComparison !== 0) {
				return requestComparison;
			}

			return left.recommendation.id.localeCompare(right.recommendation.id);
		});
	const replacements = new Map<string, BOPlanRecommendation>();

	for (const candidate of candidates) {
		replacements.set(
			candidate.recommendation.id,
			reallocateRecommendation(candidate, orderedBuckets, capacityByBucket)
		);
	}

	return {
		buildPlans: input.buildPlans.map((buildPlan) => ({
			...buildPlan,
			recommendations: buildPlan.recommendations.map(
				(recommendation) => replacements.get(recommendation.id) ?? recommendation
			)
		}))
	};
}
