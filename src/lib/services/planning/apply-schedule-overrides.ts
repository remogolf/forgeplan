import type { BOPlanRecommendation } from '$lib/domain/planning/bo-plan';
import type { POPlanRecommendation } from '$lib/domain/planning/po-plan';
import type { Scenario, ScenarioScheduleOverride } from '$lib/domain/planning/scenario';
import type { SOImpactLine } from '$lib/domain/planning/so-impact';
import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';
import type { ISODateString } from '$lib/types/common';
import { addDays, compareISODate, differenceInDays, isISODateString, maxISODate } from '$lib/utils/dates';

function deepClone<TValue>(value: TValue): TValue {
	return JSON.parse(JSON.stringify(value)) as TValue;
}

function withManualReview(
	reasons: BOPlanRecommendation['delayReasons'] | POPlanRecommendation['delayReasons'] | SOImpactLine['delayReasons']
): Array<(typeof reasons)[number]> {
	return reasons.includes('manual-review') ? reasons : [...reasons, 'manual-review'];
}

function normalizeOverrideDate(value: string | null): ISODateString | null {
	return value && isISODateString(value) ? value : null;
}

function durationDays(startDate: ISODateString | null, endDate: ISODateString | null): number {
	if (!startDate || !endDate) {
		return 0;
	}

	return Math.max(differenceInDays(startDate, endDate), 0);
}

function purchaseOverrideMap(
	scenario: Scenario
): Map<string, ScenarioScheduleOverride> {
	return new Map(
		scenario.scheduleOverrides
			.filter((override) => override.entityType === 'purchase-recommendation')
			.map((override) => [override.entityId, override] as const)
	);
}

function buildOverrideMap(
	scenario: Scenario
): Map<string, ScenarioScheduleOverride> {
	return new Map(
		scenario.scheduleOverrides
			.filter((override) => override.entityType === 'build-order')
			.map((override) => [override.entityId, override] as const)
	);
}

function salesOrderOverrideMap(
	scenario: Scenario
): Map<string, ScenarioScheduleOverride> {
	return new Map(
		scenario.scheduleOverrides
			.filter((override) => override.entityType === 'sales-order')
			.map((override) => [override.entityId, override] as const)
	);
}

function applyPurchaseOverrides(
	purchaseRecommendations: POPlanRecommendation[],
	overrideById: Map<string, ScenarioScheduleOverride>
): POPlanRecommendation[] {
	return purchaseRecommendations.map((recommendation) => {
		const override = overrideById.get(recommendation.id);

		if (!override) {
			return recommendation;
		}

		return {
			...recommendation,
			orderReleaseDate:
				normalizeOverrideDate(override.startDate) ?? recommendation.orderReleaseDate,
			projectedReceiptDate:
				normalizeOverrideDate(override.endDate ?? override.startDate) ?? recommendation.projectedReceiptDate,
			delayReasons: withManualReview(recommendation.delayReasons),
			delayReason: recommendation.delayReason ?? 'manual-review'
		};
	});
}

function applyBuildOverrides(
	buildRecommendations: BOPlanRecommendation[],
	purchaseRecommendations: POPlanRecommendation[],
	overrideById: Map<string, ScenarioScheduleOverride>
): BOPlanRecommendation[] {
	const purchaseById = new Map(purchaseRecommendations.map((recommendation) => [recommendation.id, recommendation]));

	return buildRecommendations.map((recommendation) => {
		const override = overrideById.get(recommendation.id);
		const currentDurationDays = durationDays(
			recommendation.plannedStartDate ?? recommendation.capacityPlannedStartDate,
			recommendation.plannedFinishDate ?? recommendation.capacityPlannedFinishDate
		);
		const latestPurchaseReceipt = maxISODate(
			...recommendation.relatedPurchaseRecommendationIds.map(
				(id) => purchaseById.get(id)?.projectedReceiptDate ?? null
			)
		);
		const adjustedMaterialReadyDate = maxISODate(
			recommendation.earliestMaterialReadyDate,
			latestPurchaseReceipt
		);
		let nextRecommendation: BOPlanRecommendation = {
			...recommendation,
			earliestMaterialReadyDate: adjustedMaterialReadyDate
		};

		if (
			!override &&
			adjustedMaterialReadyDate &&
			nextRecommendation.plannedStartDate &&
			compareISODate(adjustedMaterialReadyDate, nextRecommendation.plannedStartDate) > 0
		) {
			nextRecommendation = {
				...nextRecommendation,
				plannedStartDate: adjustedMaterialReadyDate,
				plannedFinishDate: addDays(adjustedMaterialReadyDate, currentDurationDays),
				materialFeasible: false,
				feasibilityStatus:
					nextRecommendation.feasibilityStatus === 'infeasible' ? 'infeasible' : 'at-risk',
				delayReasons: withManualReview(
					nextRecommendation.delayReasons.includes('material-arrival-delay')
						? nextRecommendation.delayReasons
						: [...nextRecommendation.delayReasons, 'material-arrival-delay']
				),
				delayReason: nextRecommendation.delayReason ?? 'material-arrival-delay',
				materialDelayReason: nextRecommendation.materialDelayReason ?? 'material-arrival-delay'
			};
		}

		if (!override) {
			return nextRecommendation;
		}

		const overrideStart =
			normalizeOverrideDate(override.startDate) ?? nextRecommendation.plannedStartDate;
		const overrideEnd =
			normalizeOverrideDate(override.endDate ?? override.startDate) ??
			(overrideStart ? addDays(overrideStart, currentDurationDays) : nextRecommendation.plannedFinishDate);
		const startBeforeMaterial =
			overrideStart &&
			adjustedMaterialReadyDate &&
			compareISODate(overrideStart, adjustedMaterialReadyDate) < 0;

		return {
			...nextRecommendation,
			plannedStartDate: overrideStart,
			plannedFinishDate: overrideEnd,
			materialFeasible: startBeforeMaterial ? false : nextRecommendation.materialFeasible,
			feasibilityStatus: startBeforeMaterial ? 'at-risk' : nextRecommendation.feasibilityStatus,
			delayReasons: withManualReview(
				startBeforeMaterial &&
				!nextRecommendation.delayReasons.includes('material-arrival-delay')
					? [...nextRecommendation.delayReasons, 'material-arrival-delay']
					: nextRecommendation.delayReasons
			),
			delayReason: nextRecommendation.delayReason ?? 'manual-review',
			materialDelayReason:
				startBeforeMaterial
					? nextRecommendation.materialDelayReason ?? 'material-arrival-delay'
					: nextRecommendation.materialDelayReason
		};
	});
}

function applySalesOrderOverrides(
	salesOrderImpact: MaterialPlanningCockpitView['salesOrderImpact'],
	buildRecommendations: BOPlanRecommendation[],
	overrideById: Map<string, ScenarioScheduleOverride>
): MaterialPlanningCockpitView['salesOrderImpact'] {
	if (!salesOrderImpact) {
		return salesOrderImpact;
	}

	const buildById = new Map(buildRecommendations.map((recommendation) => [recommendation.id, recommendation]));

	return {
		...salesOrderImpact,
		items: salesOrderImpact.items.map((item) => {
			const override = overrideById.get(item.salesOrderId);
			const linkedBuildFinish = maxISODate(
				...item.impactedByBuildOrderIds.map(
					(buildOrderId) => buildById.get(buildOrderId)?.plannedFinishDate ?? null
				)
			);
			const computedFeasibleDueDate = linkedBuildFinish
				? maxISODate(item.originalDueDate, linkedBuildFinish) ?? item.feasibleDueDate
				: item.feasibleDueDate;
			const overrideDueDate =
				normalizeOverrideDate(override?.endDate ?? override?.startDate ?? null) ?? null;
			const nextFeasibleDueDate = overrideDueDate ?? computedFeasibleDueDate;
			const changed =
				nextFeasibleDueDate !== item.feasibleDueDate || overrideDueDate !== null;

			return {
				...item,
				feasibleDueDate: nextFeasibleDueDate,
				onTime: nextFeasibleDueDate ? compareISODate(nextFeasibleDueDate, item.originalDueDate) <= 0 : false,
				delayReasons: changed ? withManualReview(item.delayReasons) : item.delayReasons,
				delayReason: changed ? item.delayReason ?? 'manual-review' : item.delayReason
			};
		})
	};
}

export function applyScenarioScheduleOverrides(
	planningView: MaterialPlanningCockpitView,
	scenario: Scenario | null
): MaterialPlanningCockpitView {
	if (!scenario || scenario.scheduleOverrides.length === 0) {
		return planningView;
	}

	const purchasePlanOverrides = purchaseOverrideMap(scenario);
	const buildPlanOverrides = buildOverrideMap(scenario);
	const salesOrderPlanOverrides = salesOrderOverrideMap(scenario);
	const nextPlanningView = deepClone(planningView);

	nextPlanningView.purchasePlans = nextPlanningView.purchasePlans.map((purchasePlan) => ({
		...purchasePlan,
		recommendations: applyPurchaseOverrides(purchasePlan.recommendations, purchasePlanOverrides)
	}));

	if (nextPlanningView.buildPlan) {
		const adjustedBuildRecommendations = applyBuildOverrides(
			nextPlanningView.buildPlan.recommendations,
			nextPlanningView.purchasePlans.flatMap((purchasePlan) => purchasePlan.recommendations),
			buildPlanOverrides
		);

		nextPlanningView.buildPlan = {
			...nextPlanningView.buildPlan,
			recommendations: adjustedBuildRecommendations
		};
		nextPlanningView.salesOrderImpact = applySalesOrderOverrides(
			nextPlanningView.salesOrderImpact,
			adjustedBuildRecommendations,
			salesOrderPlanOverrides
		);
	}

	if (nextPlanningView.summary && nextPlanningView.salesOrderImpact && nextPlanningView.buildPlan) {
		nextPlanningView.summary = {
			...nextPlanningView.summary,
			materialBlockedBuildOrderCount: nextPlanningView.buildPlan.recommendations.filter(
				(recommendation) => !recommendation.materialFeasible
			).length,
			delayedSalesOrderCount: nextPlanningView.salesOrderImpact.items.filter((item) => !item.onTime).length
		};
	}

	return nextPlanningView;
}
