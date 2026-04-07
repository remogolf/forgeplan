import type { StockPosition } from '$lib/domain/inventory/stock';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { DemandTimeline } from '$lib/domain/planning/demand';
import type { FGPlan } from '$lib/domain/planning/fg-plan';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';
import { compareISODate } from '$lib/utils/dates';
import { coerceNonNegativeQuantity } from '$lib/utils/numbers';

import type { Scenario } from '$lib/domain/planning/scenario';
import { applyQuantityRule } from '$lib/services/planning/rules';

export interface FGNettingInput {
	scenario: Scenario;
	demandTimelines: DemandTimeline[];
	openingStock: StockPosition[];
	incomingBuildOrders: BuildOrder[];
}

export interface FGNettingOutput {
	fgPlans: FGPlan[];
	issues: PlanningIssue[];
}

interface CommittedBuildEntry {
	id: string;
	quantity: number;
	isOverdue: boolean;
}

export function netFinishedGoods(input: FGNettingInput): FGNettingOutput {
	const availableStockByPart = new Map<string, number>();

	for (const stockPosition of input.openingStock) {
		availableStockByPart.set(
			stockPosition.partId,
			(availableStockByPart.get(stockPosition.partId) ?? 0) +
				coerceNonNegativeQuantity(stockPosition.quantityAvailable)
		);
	}

	const issues: PlanningIssue[] = [];

	const fgPlans = input.demandTimelines.map((timeline) => {
		const quantityRule = input.scenario.quantityRules.find((r) => r.partId === timeline.partId);
		const committedBuildsByBucket = new Map<string, CommittedBuildEntry[]>();

		for (const buildOrder of input.incomingBuildOrders) {
			if (buildOrder.partId !== timeline.partId || !buildOrder.plannedFinishDate) {
				continue;
			}
			const plannedFinishDate = buildOrder.plannedFinishDate;

			const bucket = timeline.buckets.find(
				(candidate) =>
					compareISODate(candidate.bucket.startDate, plannedFinishDate) <= 0 &&
					compareISODate(plannedFinishDate, candidate.bucket.endDate) <= 0
			);

			if (!bucket) {
				continue;
			}

			const builds = committedBuildsByBucket.get(bucket.bucket.key) ?? [];
			builds.push({
				id: buildOrder.id,
				quantity: coerceNonNegativeQuantity(buildOrder.quantity),
				isOverdue: buildOrder.isOverdue === true
			});
			committedBuildsByBucket.set(bucket.bucket.key, builds);
		}

		let rollingStock = availableStockByPart.get(timeline.partId) ?? 0;
		const buckets = timeline.buckets.map(
			({ bucket, totalDemand, committedSalesOrderDemand, projectedSalesOrderDemand }) => {
			const incomingBuilds = committedBuildsByBucket.get(bucket.key) ?? [];
			const incomingSupply = incomingBuilds.reduce((total, bo) => total + bo.quantity, 0);
			const overdueIncomingSupply = incomingBuilds
				.filter((bo) => bo.isOverdue)
				.reduce((total, bo) => total + bo.quantity, 0);
			const availableBeforeDemand = rollingStock + incomingSupply;
			const availableWithoutOverdue = rollingStock + (incomingSupply - overdueIncomingSupply);
			const rawShortage = Math.max(totalDemand - availableBeforeDemand, 0);
			const shortageWithoutOverdue = Math.max(totalDemand - availableWithoutOverdue, 0);
			
			// Apply Quantity Rules (MOQ, Lot Size, etc.)
			const quantityAdjustment = applyQuantityRule(rawShortage, quantityRule);
			const requiredBuildQuantity = quantityAdjustment.adjustedQuantity;
			
			const closingStock = Math.max(availableBeforeDemand + requiredBuildQuantity - totalDemand, 0);
			const bucketSignals = timeline.signals.filter((signal) => signal.bucketKey === bucket.key);
			const overdueSourceBuildOrderIds = incomingBuilds
				.filter((bo) => bo.isOverdue)
				.map((bo) => bo.id);
			const supplyRiskReasons: Array<'overdue-committed-bo'> =
				rawShortage === 0 && shortageWithoutOverdue > 0 ? ['overdue-committed-bo'] : [];
			const coverageStatus =
				rawShortage > 0 ? 'short' : supplyRiskReasons.length > 0 ? 'covered-at-risk' : 'covered';

			if (supplyRiskReasons.length > 0) {
				for (const overdueId of overdueSourceBuildOrderIds) {
					issues.push({
						id: `fg-netting:overdue-bo:${overdueId}:${bucket.key}`,
						severity: 'warning',
						code: 'overdue-committed-bo',
						message: `Committed build order is overdue and is the only supply preventing a shortage of ${shortageWithoutOverdue} unit(s) in bucket ${bucket.key}. If it slips further, demand will be uncovered.`,
						partId: timeline.partId,
						buildOrderId: overdueId,
						salesOrderIds: Array.from(
							new Set(
								bucketSignals
									.map((signal) => signal.salesOrderId)
									.filter((id): id is string => Boolean(id))
							)
						)
					});
				}
			}

			const fgPlanBucket: FGPlan['buckets'][number] = {
				partId: timeline.partId,
				bucketKey: bucket.key,
				startDate: bucket.startDate,
				endDate: bucket.endDate,
				openingStock: rollingStock,
				incomingSupply,
				overdueIncomingSupply,
				availableBeforeDemand,
				committedDemand: committedSalesOrderDemand,
				projectedDemand: projectedSalesOrderDemand,
				demand: totalDemand,
				shortage: rawShortage,
				requiredBuildQuantity,
				closingStock,
				coverageStatus,
				supplyRiskReasons,
				sourceBuildOrderIds: incomingBuilds.map((bo) => bo.id),
				overdueSourceBuildOrderIds,
				relatedDemandSignalIds: bucketSignals.map((signal) => signal.id),
				relatedSalesOrderIds: Array.from(
					new Set(
						bucketSignals
							.map((signal) => signal.salesOrderId)
							.filter((salesOrderId): salesOrderId is string => Boolean(salesOrderId))
					)
				)
			};

			rollingStock = closingStock;

			return fgPlanBucket;
		});

		return {
			scenarioId: timeline.scenarioId,
			partId: timeline.partId,
			buckets
		} satisfies FGPlan;
	});

	return { fgPlans, issues };
}
