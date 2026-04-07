import type { StockPosition } from '$lib/domain/inventory/stock';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { BOPlan, BOPlanRecommendation } from '$lib/domain/planning/bo-plan';
import type {
	ComponentDemand,
	ComponentDemandCoverage
} from '$lib/domain/planning/component-demand';
import type { DemandTimeline } from '$lib/domain/planning/demand';
import type { FGPlan } from '$lib/domain/planning/fg-plan';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';
import type { POPlan } from '$lib/domain/planning/po-plan';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { SOImpactLine, SOImpactSummary } from '$lib/domain/planning/so-impact';
import type { DelayReasonCode, ISODateString } from '$lib/types/common';
import { addDays, compareISODate, differenceInDays, maxISODate } from '$lib/utils/dates';
import { netComponentSupply } from '$lib/services/planning/component-netting';
import { recheckBuildCapacityAfterMaterial } from '$lib/services/planning/capacity-recheck';

export interface FeasibilityPassInput {
	scenario: Scenario;
	salesOrders: SalesOrder[];
	demandTimelines: DemandTimeline[];
	fgPlans: FGPlan[];
	buildPlans: BOPlan[];
	purchasePlans: POPlan[];
	componentDemands: ComponentDemand[];
	componentCoverage: ComponentDemandCoverage[];
	stockPositions: StockPosition[];
	committedPurchaseOrders: PurchaseOrder[];
	planningIssues?: PlanningIssue[];
}

export interface FeasibilityPassOutput {
	adjustedBuildPlans: BOPlan[];
	adjustedPurchasePlans: POPlan[];
	salesOrderImpact: SOImpactSummary;
}

type SupplyKind = 'opening-stock' | 'committed-bo' | 'recommended-bo';

interface SupplyEvent {
	id: string;
	partId: string;
	availableDate: ISODateString;
	quantityRemaining: number;
	sourceBuildOrderId: string | null;
	supplyKind: SupplyKind;
	isFromOverdueCommittedBO: boolean;
	committedBuildOrderIds: string[];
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

function computeCoverageReadyDate(coverage: ComponentDemandCoverage): ISODateString | null {
	if (coverage.coverageStatus === 'short') {
		return null;
	}

	return coverage.earliestCoverageDate ?? coverage.requiredDate;
}

function adjustBuildRecommendation(
	recommendation: BOPlanRecommendation,
	componentDemands: ComponentDemand[],
	committedCoverage: ComponentDemandCoverage[],
	finalCoverage: ComponentDemandCoverage[],
	relatedPurchasePlans: POPlan[],
	planningIssues: PlanningIssue[]
): BOPlanRecommendation {
	const relatedDemands = componentDemands.filter(
		(componentDemand) => componentDemand.sourceBuildOrderId === recommendation.id
	);
	const relatedCommittedCoverage = committedCoverage.filter(
		(coverage) => coverage.sourceBuildOrderId === recommendation.id
	);
	const relatedFinalCoverage = finalCoverage.filter(
		(coverage) => coverage.sourceBuildOrderId === recommendation.id
	);
	const relatedPurchaseRecommendations = relatedPurchasePlans.flatMap((purchasePlan) =>
		purchasePlan.recommendations.filter((recommendationItem) =>
			recommendationItem.relatedBuildOrderIds.includes(recommendation.id)
		)
	);
	const relatedIssues = planningIssues.filter((issue) => issue.buildOrderId === recommendation.id);
	const capacityDelayReasons = recommendation.delayReasons.filter(
		(reason) => reason === 'bo-capacity-constraint'
	);

	let materialDelayReasons: Array<Exclude<DelayReasonCode, 'none'>> = [];

	if (relatedIssues.some((issue) => issue.code === 'missing-bom-data')) {
		materialDelayReasons = ['missing-bom-data'];
	} else if (
		relatedPurchaseRecommendations.some(
			(purchaseRecommendation) => purchaseRecommendation.delayReason === 'missing-supplier-part'
		)
	) {
		materialDelayReasons = ['missing-supplier-part'];
	} else if (
		relatedPurchaseRecommendations.some(
			(purchaseRecommendation) => purchaseRecommendation.delayReason === 'missing-supplier-lead-time'
		)
	) {
		materialDelayReasons = ['missing-supplier-lead-time'];
	} else if (
		relatedPurchaseRecommendations.some((purchaseRecommendation) =>
			purchaseRecommendation.delayReasons.includes('supplier-lead-time')
		)
	) {
		materialDelayReasons = ['supplier-lead-time'];
	} else if (
		relatedPurchaseRecommendations.some(
			(purchaseRecommendation) => purchaseRecommendation.delayReason === 'late-po-release'
		)
	) {
		materialDelayReasons = ['late-po-release'];
	} else if (
		relatedCommittedCoverage.some((coverage) => coverage.coverageStatus === 'covered-late')
	) {
		materialDelayReasons = ['late-committed-po'];
	} else if (relatedFinalCoverage.some((coverage) => coverage.coverageStatus === 'covered-late')) {
		materialDelayReasons = ['material-arrival-delay'];
	} else if (relatedFinalCoverage.some((coverage) => coverage.coverageStatus === 'short')) {
		materialDelayReasons = ['component-shortage'];
	}

	const blockingComponentPartIds = Array.from(
		new Set(
			relatedFinalCoverage
				.filter((coverage) => coverage.coverageStatus !== 'covered-on-time')
				.map((coverage) => coverage.componentPartId)
		)
	);
	const earliestMaterialReadyDate = maxISODate(
		...relatedFinalCoverage.map((coverage) => computeCoverageReadyDate(coverage))
	);
	const materialFeasible =
		relatedIssues.every((issue) => issue.code !== 'missing-bom-data') &&
		relatedPurchaseRecommendations.every(
			(purchaseRecommendation) => purchaseRecommendation.feasibilityStatus !== 'infeasible'
		) &&
		relatedFinalCoverage.every((coverage) => coverage.coverageStatus !== 'short');
	const durationDays =
		recommendation.capacityPlannedStartDate && recommendation.capacityPlannedFinishDate
			? differenceInDays(
					recommendation.capacityPlannedStartDate,
					recommendation.capacityPlannedFinishDate
				)
			: 0;
	const adjustedStartDate =
		!materialFeasible
			? null
			: recommendation.capacityPlannedStartDate && earliestMaterialReadyDate
				? compareISODate(earliestMaterialReadyDate, recommendation.capacityPlannedStartDate) > 0
					? earliestMaterialReadyDate
					: recommendation.capacityPlannedStartDate
				: recommendation.capacityPlannedStartDate;
	const adjustedFinishDate =
		adjustedStartDate && recommendation.capacityPlannedFinishDate
			? addDays(adjustedStartDate, durationDays)
			: null;
	const combinedDelayReasons = combineDelayReasons(capacityDelayReasons, materialDelayReasons);
	const materialDelayReason = rankDelayReason(materialDelayReasons);
	const delayReason = rankDelayReason(combinedDelayReasons);

	return {
		...recommendation,
		plannedStartDate: adjustedStartDate,
		plannedFinishDate: adjustedFinishDate,
		feasibilityStatus:
			recommendation.feasibilityStatus === 'infeasible' || !materialFeasible
				? 'infeasible'
				: combinedDelayReasons.length > 0
					? 'at-risk'
					: 'feasible',
		delayReason,
		delayReasons: combinedDelayReasons,
		materialFeasible,
		earliestMaterialReadyDate,
		materialDelayReason,
		blockingComponentPartIds:
			relatedDemands.length === 0 && relatedIssues.length === 0 ? [] : blockingComponentPartIds,
		relatedPurchaseRecommendationIds: relatedPurchaseRecommendations.map(
			(purchaseRecommendation) => purchaseRecommendation.id
		)
	};
}

export function runFeasibilityPass(input: FeasibilityPassInput): FeasibilityPassOutput {
	const finalCoverage = netComponentSupply({
		scenario: input.scenario,
		componentDemands: input.componentDemands,
		stockPositions: input.stockPositions,
		incomingPurchaseOrders: input.committedPurchaseOrders,
		plannedPurchasePlans: input.purchasePlans
	}).demandCoverage;

	const materialAdjustedBuildPlans = input.buildPlans.map((buildPlan) => ({
		...buildPlan,
		recommendations: buildPlan.recommendations.map((recommendation) =>
			adjustBuildRecommendation(
				recommendation,
				input.componentDemands,
				input.componentCoverage,
				finalCoverage,
				input.purchasePlans,
				input.planningIssues ?? []
			)
		)
	}));
	const adjustedBuildPlans = recheckBuildCapacityAfterMaterial({
		scenario: input.scenario,
		buildPlans: materialAdjustedBuildPlans
	}).buildPlans;
	const bucketByKey = new Map(input.scenario.projectionBuckets.map((bucket) => [bucket.key, bucket]));
	const salesOrderImpactItems: SOImpactLine[] = [];
	const adjustedBuildRecommendationById = new Map(
		adjustedBuildPlans.flatMap((buildPlan) =>
			buildPlan.recommendations.map((recommendation) => [recommendation.id, recommendation] as const)
		)
	);

	for (const demandTimeline of input.demandTimelines) {
		const fgPlan = input.fgPlans.find((candidate) => candidate.partId === demandTimeline.partId);
		const buildPlan = adjustedBuildPlans.find((candidate) => candidate.partId === demandTimeline.partId);

		if (!fgPlan) {
			continue;
		}

		const supplyEvents: SupplyEvent[] = [];
		const firstBucket = fgPlan.buckets[0];

		if (firstBucket?.openingStock) {
			supplyEvents.push({
				id: `supply:opening:${fgPlan.partId}`,
				partId: fgPlan.partId,
				availableDate: input.scenario.horizon.startDate,
				quantityRemaining: firstBucket.openingStock,
				sourceBuildOrderId: null,
				supplyKind: 'opening-stock',
				isFromOverdueCommittedBO: false,
				committedBuildOrderIds: []
			});
		}

		for (const bucket of fgPlan.buckets) {
			const healthySupply = bucket.incomingSupply - bucket.overdueIncomingSupply;
			const healthyBOIds = bucket.sourceBuildOrderIds.filter(
				(id) => !bucket.overdueSourceBuildOrderIds.includes(id)
			);

			if (healthySupply > 0) {
				supplyEvents.push({
					id: `supply:committed:${fgPlan.partId}:${bucket.bucketKey}`,
					partId: fgPlan.partId,
					availableDate: bucket.endDate,
					quantityRemaining: healthySupply,
					sourceBuildOrderId: healthyBOIds[0] ?? null,
					supplyKind: 'committed-bo',
					isFromOverdueCommittedBO: false,
					committedBuildOrderIds: healthyBOIds
				});
			}

			if (bucket.overdueIncomingSupply > 0) {
				supplyEvents.push({
					id: `supply:committed-overdue:${fgPlan.partId}:${bucket.bucketKey}`,
					partId: fgPlan.partId,
					availableDate: bucket.endDate,
					quantityRemaining: bucket.overdueIncomingSupply,
					sourceBuildOrderId: bucket.overdueSourceBuildOrderIds[0] ?? null,
					supplyKind: 'committed-bo',
					isFromOverdueCommittedBO: true,
					committedBuildOrderIds: bucket.overdueSourceBuildOrderIds
				});
			}
		}

		for (const recommendation of buildPlan?.recommendations ?? []) {
			if (!recommendation.plannedFinishDate || recommendation.requestedQuantity <= 0) {
				continue;
			}

			supplyEvents.push({
				id: `supply:planned:${recommendation.id}`,
				partId: fgPlan.partId,
				availableDate: recommendation.plannedFinishDate,
				quantityRemaining: recommendation.requestedQuantity,
				sourceBuildOrderId: recommendation.id,
				supplyKind: 'recommended-bo',
				isFromOverdueCommittedBO: false,
				committedBuildOrderIds: []
			});
		}

		supplyEvents.sort((left, right) => compareISODate(left.availableDate, right.availableDate));

		for (const signal of demandTimeline.signals) {
			let remainingDemand = signal.quantity;
			let completionDate = input.scenario.horizon.startDate;
			const impactedBuildOrderIds = new Set<string>();
			const impactedPurchaseRecommendationIds = new Set<string>();
			const blockingComponentPartIds = new Set<string>();
			const delayReasons = new Set<Exclude<DelayReasonCode, 'none'>>();
			let openingStockConsumed = 0;
			let committedBOConsumed = 0;
			let overdueBOConsumed = 0;
			let recommendedBOConsumed = 0;
			const consumedCommittedBOIds = new Set<string>();
			const consumedRecommendedBOIds = new Set<string>();

			for (const supplyEvent of supplyEvents) {
				if (remainingDemand <= 0) {
					break;
				}

				if (supplyEvent.quantityRemaining <= 0) {
					continue;
				}

				const consumedQuantity = Math.min(supplyEvent.quantityRemaining, remainingDemand);
				supplyEvent.quantityRemaining -= consumedQuantity;
				remainingDemand -= consumedQuantity;

				if (compareISODate(completionDate, supplyEvent.availableDate) < 0) {
					completionDate = supplyEvent.availableDate;
				}

				if (supplyEvent.supplyKind === 'opening-stock') {
					openingStockConsumed += consumedQuantity;
				} else if (supplyEvent.supplyKind === 'committed-bo') {
					committedBOConsumed += consumedQuantity;
					for (const id of supplyEvent.committedBuildOrderIds) {
						consumedCommittedBOIds.add(id);
					}
					if (supplyEvent.isFromOverdueCommittedBO) {
						overdueBOConsumed += consumedQuantity;
					}
				} else if (supplyEvent.supplyKind === 'recommended-bo') {
					recommendedBOConsumed += consumedQuantity;
					if (supplyEvent.sourceBuildOrderId) {
						consumedRecommendedBOIds.add(supplyEvent.sourceBuildOrderId);
					}
				}

				if (signal.layer === 'committed-plan' && supplyEvent.supplyKind === 'recommended-bo' && supplyEvent.sourceBuildOrderId) {
					impactedBuildOrderIds.add(supplyEvent.sourceBuildOrderId);
					const buildRecommendation = adjustedBuildRecommendationById.get(supplyEvent.sourceBuildOrderId);

					for (const purchaseRecommendationId of buildRecommendation?.relatedPurchaseRecommendationIds ?? []) {
						impactedPurchaseRecommendationIds.add(purchaseRecommendationId);
					}

					for (const partId of buildRecommendation?.blockingComponentPartIds ?? []) {
						blockingComponentPartIds.add(partId);
					}

					for (const reason of buildRecommendation?.delayReasons ?? []) {
						delayReasons.add(reason);
					}
				}
			}

			if (signal.layer !== 'committed-plan' || !signal.salesOrderId || !signal.salesOrderLineId) {
				continue;
			}

			const feasibleDueDate =
				remainingDemand > 0
					? null
					: compareISODate(completionDate, signal.requiredDate) <= 0
						? signal.requiredDate
						: completionDate;
			const onTime =
				feasibleDueDate !== null && compareISODate(feasibleDueDate, signal.requiredDate) <= 0;
			const isAtRisk = onTime && overdueBOConsumed > 0;
			const riskReasons: Array<Exclude<DelayReasonCode, 'none'>> =
				isAtRisk ? ['overdue-committed-bo'] : [];
			const orderedDelayReasons = onTime
				? []
				: combineDelayReasons(
						Array.from(delayReasons),
						remainingDemand > 0 ? ['fg-shortage'] : undefined
					);

			salesOrderImpactItems.push({
				salesOrderId: signal.salesOrderId,
				salesOrderLineId: signal.salesOrderLineId,
				partId: signal.partId,
				originalDueDate: signal.requiredDate,
				feasibleDueDate,
				onTime,
				isAtRisk,
				riskReasons,
				delayReason: onTime ? null : rankDelayReason(orderedDelayReasons),
				delayReasons: orderedDelayReasons,
				blockingComponentPartIds: Array.from(blockingComponentPartIds),
				impactedByBuildOrderIds: Array.from(impactedBuildOrderIds),
				impactedByPurchaseRecommendationIds: Array.from(impactedPurchaseRecommendationIds),
				coverageSources: {
					openingStockQuantity: openingStockConsumed,
					committedBOQuantity: committedBOConsumed,
					committedBOIds: Array.from(consumedCommittedBOIds),
					recommendedBOQuantity: recommendedBOConsumed,
					recommendedBOIds: Array.from(consumedRecommendedBOIds)
				}
			});
		}
	}

	return {
		adjustedBuildPlans,
		adjustedPurchasePlans: input.purchasePlans,
		salesOrderImpact: {
			scenarioId: input.scenario.id,
			items: salesOrderImpactItems
		}
	};
}
