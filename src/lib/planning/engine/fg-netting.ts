import { netFinishedGoods } from '$lib/services/planning/fg-netting';
import type {
	DemandTimelineState,
	FGNettingState,
	FGShortageState,
	RawPlanningInputsState
} from '$lib/planning/models/state-graph';

export function runFGNetting(
	rawInputs: RawPlanningInputsState,
	demandTimeline: DemandTimelineState
): FGNettingState {
	if (!rawInputs.scenario) {
		return {
			plans: [],
			focusPlan: null,
			issues: []
		};
	}

	const result = netFinishedGoods({
		scenario: rawInputs.scenario,
		demandTimelines: demandTimeline.timelines,
		openingStock: rawInputs.stockPositions,
		incomingBuildOrders: rawInputs.committedBuildOrders
	});

	return {
		plans: result.fgPlans,
		focusPlan: result.fgPlans.find((plan) => plan.partId === rawInputs.focusPartId) ?? null,
		issues: result.issues
	};
}

export function deriveFGShortageState(fgNetting: FGNettingState): FGShortageState {
	const items = fgNetting.plans.flatMap((plan) =>
		plan.buckets
			.filter((bucket) => bucket.requiredBuildQuantity > 0)
			.map((bucket) => ({
				partId: plan.partId,
				bucketKey: bucket.bucketKey,
				startDate: bucket.startDate,
				endDate: bucket.endDate,
				shortageQuantity: bucket.shortage,
				requiredBuildQuantity: bucket.requiredBuildQuantity,
				relatedSalesOrderIds: bucket.relatedSalesOrderIds
			}))
	);

	return {
		items,
		totalShortageQuantity: items.reduce((total, item) => total + item.shortageQuantity, 0),
		firstShortageBucketKey: items[0]?.bucketKey ?? null
	};
}
