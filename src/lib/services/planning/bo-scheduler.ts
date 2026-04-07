import type { BuildOrder } from '$lib/domain/orders/build-order';
import type {
	BOPlan,
	BOPlanRecommendation,
	BuildCapacityAllocation
} from '$lib/domain/planning/bo-plan';
import type { FGPlan } from '$lib/domain/planning/fg-plan';
import type { Scenario } from '$lib/domain/planning/scenario';
import { applyQuantityRule } from '$lib/services/planning/rules';
import { addDays, compareISODate } from '$lib/utils/dates';
import { coerceNonNegativeQuantity } from '$lib/utils/numbers';

export interface BOSchedulerInput {
	scenario: Scenario;
	fgPlans: FGPlan[];
	committedBuildOrders: BuildOrder[];
}

export interface BOSchedulerOutput {
	buildPlans: BOPlan[];
}

export function scheduleBuildOrders(input: BOSchedulerInput): BOSchedulerOutput {
	const orderedBuckets = input.scenario.projectionBuckets
		.slice()
		.sort((left, right) => compareISODate(left.startDate, right.startDate));
	const bucketIndexByKey = new Map(orderedBuckets.map((bucket, index) => [bucket.key, index]));
	const capacityByBucket = new Map(
		orderedBuckets.map((bucket) => {
			const resourceCapacities = input.scenario.capacityAssumptions
					.filter((assumption) => assumption.bucketKey === bucket.key)
					.map((assumption) => ({
						resourceId: assumption.resourceId,
						remainingUnits: coerceNonNegativeQuantity(assumption.availableUnits ?? 0)
					}));

			return [bucket.key, resourceCapacities];
		})
	);

	const smoothingHorizonWeeks = input.scenario.policyFlags.capacitySmoothingHorizonWeeks;
	const quantityRulesByPart = new Map(
		input.scenario.quantityRules.map((rule) => [rule.partId, rule])
	);

	const buildPlans = input.fgPlans.map((fgPlan) => {
		const leadTimeDays =
			input.scenario.leadTimeAssumptions.find(
				(assumption) =>
					assumption.subjectType === 'finished-good' && assumption.subjectId === fgPlan.partId
			)?.leadTimeDays ?? 0;
		const quantityRule = quantityRulesByPart.get(fgPlan.partId);

		// Forward pass: track virtual surplus from MOQ over-build so it can absorb future shortages.
		let virtualSurplus = 0;
		const consumedBucketKeys = new Set<string>();
		const recommendations: BOPlanRecommendation[] = [];

		for (const anchorBucket of fgPlan.buckets) {
			if (consumedBucketKeys.has(anchorBucket.bucketKey)) continue;

			// Net off any surplus carried from a previous BO's MOQ over-build.
			const effectiveShortage = Math.max(anchorBucket.shortage - virtualSurplus, 0);
			virtualSurplus = Math.max(virtualSurplus - anchorBucket.shortage, 0);

			if (effectiveShortage <= 0) continue;

			// --- Look-ahead: pull future shortage buckets into this BO if spare capacity allows ---
			let aggregateRawShortage = effectiveShortage;
			const pulledBuckets: typeof fgPlan.buckets = [];

			if (smoothingHorizonWeeks !== null && smoothingHorizonWeeks > 0) {
				const anchorIndex = bucketIndexByKey.get(anchorBucket.bucketKey) ?? 0;

				// Estimate available capacity in the anchor bucket to determine spare.
				const anchorCapacities = capacityByBucket.get(anchorBucket.bucketKey) ?? [];
				const availableNow = anchorCapacities.reduce((sum, rc) => sum + rc.remainingUnits, 0);
				let spare = Math.max(availableNow - effectiveShortage, 0);

				for (const futureB of fgPlan.buckets) {
					if (spare <= 0) break;

					const futureBIndex = bucketIndexByKey.get(futureB.bucketKey) ?? 0;
					const weeksAhead = futureBIndex - anchorIndex;
					if (weeksAhead <= 0 || weeksAhead > smoothingHorizonWeeks) continue;
					if (consumedBucketKeys.has(futureB.bucketKey)) continue;
					if (futureB.shortage <= 0) continue;

					// Only pull in a future bucket if spare capacity can cover it entirely.
					if (futureB.shortage <= spare) {
						spare -= futureB.shortage;
						aggregateRawShortage += futureB.shortage;
						consumedBucketKeys.add(futureB.bucketKey);
						pulledBuckets.push(futureB);
					}
				}
			}

			// Re-apply quantity rules once on the aggregate raw shortage.
			const { adjustedQuantity } = applyQuantityRule(aggregateRawShortage, quantityRule);
			const totalQuantity = coerceNonNegativeQuantity(adjustedQuantity);

			// Carry any MOQ over-build forward as virtual surplus.
			virtualSurplus += Math.max(totalQuantity - aggregateRawShortage, 0);

			// --- Existing allocation loop, now using totalQuantity ---
			let remainingQuantity = totalQuantity;
			const allocations: BuildCapacityAllocation[] = [];
			const sourceBucketIndex = bucketIndexByKey.get(anchorBucket.bucketKey) ?? 0;

			for (let bucketIndex = sourceBucketIndex; bucketIndex < orderedBuckets.length; bucketIndex += 1) {
				const finishBucket = orderedBuckets[bucketIndex];
				const resourceCapacities = capacityByBucket.get(finishBucket.key) ?? [];

				for (const resourceCapacity of resourceCapacities) {
					if (remainingQuantity <= 0 || resourceCapacity.remainingUnits <= 0) {
						continue;
					}

					const allocatedQuantity = Math.min(resourceCapacity.remainingUnits, remainingQuantity);
					resourceCapacity.remainingUnits -= allocatedQuantity;
					remainingQuantity -= allocatedQuantity;
					allocations.push({
						resourceId: resourceCapacity.resourceId,
						bucketKey: finishBucket.key,
						requestedQuantity: totalQuantity,
						allocatedQuantity,
						status:
							finishBucket.key === anchorBucket.bucketKey ? 'within-capacity' : 'deferred'
					});
				}

				if (remainingQuantity <= 0) {
					break;
				}
			}

			const lastAllocation = allocations[allocations.length - 1];
			const earliestAllocation = allocations[0];
			const finalBucketIndex = lastAllocation
				? (bucketIndexByKey.get(lastAllocation.bucketKey) ?? sourceBucketIndex)
				: sourceBucketIndex;
			const delayedBeyondRequested = finalBucketIndex > sourceBucketIndex;
			const requestedFinishDate = anchorBucket.endDate;
			const plannedFinishDate = lastAllocation
				? orderedBuckets[finalBucketIndex]?.endDate ?? anchorBucket.endDate
				: null;
			const plannedStartDate =
				earliestAllocation && plannedFinishDate
					? addDays(
							orderedBuckets[bucketIndexByKey.get(earliestAllocation.bucketKey) ?? sourceBucketIndex]
								.startDate,
							-leadTimeDays
						)
					: null;

			const allConsumedBucketKeys = [
				anchorBucket.bucketKey,
				...pulledBuckets.map((b) => b.bucketKey)
			];
			const allRelatedSalesOrderIds = Array.from(
				new Set([
					...anchorBucket.relatedSalesOrderIds,
					...pulledBuckets.flatMap((b) => b.relatedSalesOrderIds)
				])
			);

			recommendations.push({
				id: `bo-plan:${fgPlan.partId}:${anchorBucket.bucketKey}`,
				partId: fgPlan.partId,
				requestedQuantity: totalQuantity,
				requestedFinishDate,
				capacityPlannedStartDate: plannedStartDate,
				capacityPlannedFinishDate: plannedFinishDate,
				plannedStartDate,
				plannedFinishDate,
				capacityStatus:
					remainingQuantity > 0
						? 'over-capacity'
						: delayedBeyondRequested
							? 'deferred'
							: 'within-capacity',
				feasibilityStatus:
					remainingQuantity > 0
						? 'infeasible'
						: delayedBeyondRequested
							? 'at-risk'
							: 'feasible',
				delayReason:
					remainingQuantity > 0 || delayedBeyondRequested ? 'bo-capacity-constraint' : null,
				delayReasons:
					remainingQuantity > 0 || delayedBeyondRequested ? ['bo-capacity-constraint'] : [],
				materialFeasible: true,
				earliestMaterialReadyDate: plannedStartDate,
				materialDelayReason: null,
				blockingComponentPartIds: [],
				relatedPurchaseRecommendationIds: [],
				sourceDemandBucketKey: anchorBucket.bucketKey,
				consumedDemandBucketKeys: allConsumedBucketKeys,
				relatedSalesOrderIds: allRelatedSalesOrderIds,
				allocations
			});
		}

		return {
			scenarioId: fgPlan.scenarioId,
			partId: fgPlan.partId,
			recommendations
		} satisfies BOPlan;
	});

	return { buildPlans };
}
