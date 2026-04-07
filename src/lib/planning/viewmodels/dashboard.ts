import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { ComponentDemandCoverage } from '$lib/domain/planning/component-demand';
import type { Part } from '$lib/domain/inventory/part';
import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';
import type { DelayReasonCode, EntityId, ISODateString, DayBucketKey } from '$lib/types/common';
import { buildPlanningDebugViewModel } from '$lib/planning/debug/viewmodel';
import { findQuantityRuleApplicationLabels } from '$lib/services/scenarios/scenario-controls';
import { buildFGTransitionViewModel } from '$lib/viewmodels/cockpit/fg-transition';
import {
	buildComponentStockChartViewModel,
	type ComponentStockChartViewModel
} from '$lib/viewmodels/cockpit/component-stock';
import type {
	BORecommendationRowViewModel,
	CockpitIssueRowViewModel,
	CockpitSummaryCard,
	CommittedBORowViewModel,
	CommittedPORowViewModel,
	CommittedSORowViewModel,
	ComponentShortageRowViewModel,
	PORecommendationRowViewModel,
	SOImpactRowViewModel,
	CockpitSelectionPeggingViewModel
} from '$lib/viewmodels/cockpit/presentation';

export interface PlanningDashboardViewModel {
	demandTimeline: MaterialPlanningCockpitView['demandTimeline'];
	projectedDemandEntries: DemandProjectionEntry[];
	focusPart: MaterialPlanningCockpitView['focusPart'];
	scenario: MaterialPlanningCockpitView['scenario'];
	summary: MaterialPlanningCockpitView['summary'];
	fgTransition: ReturnType<typeof buildFGTransitionViewModel>;
	shortageSummaryCards: CockpitSummaryCard[];
	componentShortages: ComponentShortageRowViewModel[];
	demandCoverage: ComponentDemandCoverage[];
	issues: CockpitIssueRowViewModel[];
	committedSalesOrders: CommittedSORowViewModel[];
	committedBuildOrders: CommittedBORowViewModel[];
	committedPurchaseOrders: CommittedPORowViewModel[];
	buildOrders: BORecommendationRowViewModel[];
	purchaseRecommendations: PORecommendationRowViewModel[];
	salesOrderImpacts: SOImpactRowViewModel[];
	componentStockCharts: ComponentStockChartViewModel[];
	projectedDemandFeasibleWindows: Record<string, ISODateString | null>;
	debug: ReturnType<typeof buildPlanningDebugViewModel>;
}

function partLabel(partById: Map<EntityId, Part>, partId: EntityId): string {
	const part = partById.get(partId);

	return part ? `${part.sku} ${part.name}` : partId;
}

function compareISODate(left: ISODateString, right: ISODateString): number {
	return left.localeCompare(right);
}

function orderStatus(
	feasibleDueDate: ISODateString | null,
	originalDueDate: ISODateString
): 'on-time' | 'delayed' | 'blocked' {
	if (!feasibleDueDate) {
		return 'blocked';
	}

	return compareISODate(feasibleDueDate, originalDueDate) <= 0 ? 'on-time' : 'delayed';
}

function buildStatus(
	plannedStart: ISODateString | null,
	plannedFinish: ISODateString | null,
	materialReadyDate: ISODateString | null,
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>
): 'on-time' | 'delayed' | 'blocked' {
	if (!plannedStart || !plannedFinish) {
		return 'blocked';
	}

	if (
		reasonCodes.length > 0 ||
		(materialReadyDate !== null && compareISODate(materialReadyDate, plannedStart) > 0)
	) {
		return 'delayed';
	}

	return 'on-time';
}

function purchaseStatus(
	projectedReceiptDate: ISODateString | null,
	requiredReceiptDate: ISODateString,
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>
): 'on-time' | 'delayed' | 'blocked' {
	if (!projectedReceiptDate) {
		return 'blocked';
	}

	return reasonCodes.length > 0 || compareISODate(projectedReceiptDate, requiredReceiptDate) > 0
		? 'delayed'
		: 'on-time';
}

export function buildPlanningDashboardViewModel(input: {
	planningView: MaterialPlanningCockpitView;
	parts: Part[];
	projectedDemandEntries: DemandProjectionEntry[];
	today: ISODateString;
}): PlanningDashboardViewModel {
	const fgPlan =
		input.planningView.fgPlan ?? input.planningView.stateGraph?.fgNetting.focusPlan ?? null;
	const focusPart =
		input.planningView.focusPart ?? input.planningView.stateGraph?.rawInputs.focusPart ?? null;
	const partById = new Map(input.parts.map((part) => [part.id, part]));
	const salesOrderById = new Map(
		input.planningView.committedSalesOrders.map((salesOrder) => [salesOrder.id, salesOrder])
	);

	const componentShortages: ComponentShortageRowViewModel[] = input.planningView.componentPlans
		.flatMap((componentPlan) =>
			componentPlan.lines
				.filter(
					(line) =>
						line.shortage > 0 ||
						line.netAvailabilityStatus !== 'covered-on-time'
				)
				.map((line) => {
					const relatedPurchaseRecommendationIds = input.planningView.purchasePlans
						.filter((purchasePlan) => purchasePlan.partId === componentPlan.componentPartId)
						.flatMap((purchasePlan) =>
							purchasePlan.recommendations
								.filter((recommendation) =>
									recommendation.sourceShortageBucketKeys.includes(line.bucketKey)
								)
								.map((recommendation) => recommendation.id)
						);
					const reasonCodes: Array<Exclude<DelayReasonCode, 'none'>> = [];

					if (line.shortage > 0) {
						reasonCodes.push('component-shortage');
					}

					if (line.netAvailabilityStatus === 'covered-late') {
						reasonCodes.push('late-committed-po');
					}

					return {
						key: `component-shortage:${componentPlan.componentPartId}:${line.bucketKey}`,
						partId: componentPlan.componentPartId,
						partLabel: partLabel(partById, componentPlan.componentPartId),
						bucketKey: line.bucketKey,
						requiredDate: line.requiredDate,
						status: (
							line.shortage > 0
								? 'short'
								: line.netAvailabilityStatus === 'covered-late'
									? 'late'
									: 'covered'
						) as ComponentShortageRowViewModel['status'],
						openingStock: line.openingStock,
						incomingCommittedSupply: line.incomingCommittedSupply,
						grossDemand: line.grossDemand,
						shortage: line.shortage,
						closingStock: line.closingStock,
						relatedBuildOrderIds: line.sourceBuildOrderIds,
						relatedSalesOrderIds: line.relatedSalesOrderIds,
						relatedPurchaseRecommendationIds,
						reasonCodes
					};
				})
		)
		.sort((left, right) => {
			const dateComparison = compareISODate(left.requiredDate, right.requiredDate);
			return dateComparison !== 0 ? dateComparison : left.partLabel.localeCompare(right.partLabel);
		});

	const committedBuildOrders: CommittedBORowViewModel[] = input.planningView.committedBuildOrders
		.filter((buildOrder) => buildOrder.status !== 'complete' && buildOrder.status !== 'cancelled')
		.map((buildOrder) => {
			const endDate = buildOrder.plannedFinishDate ?? null;
			const startDate = buildOrder.plannedStartDate ?? endDate;
			const isPastEndDate = endDate && compareISODate(endDate, input.today) < 0;
			const isPastOrCurrentStartDate = startDate && compareISODate(startDate, input.today) <= 0;
			const isFutureEndDate = endDate && compareISODate(endDate, input.today) >= 0;

			let timingStatus: 'overdue' | 'in-progress' | 'upcoming' = 'upcoming';

			if (isPastEndDate) {
				timingStatus = 'overdue';
			} else if ((isPastOrCurrentStartDate && isFutureEndDate) || buildOrder.status === 'in-progress') {
				timingStatus = 'in-progress';
			}

			return {
				key: `committed-build-order:${buildOrder.id}`,
				id: buildOrder.id,
				orderLabel: buildOrder.orderNumber,
				partId: buildOrder.partId,
				quantity: buildOrder.remainingQuantity ?? buildOrder.quantity,
				status: buildOrder.status,
				timingStatus,
				startDate,
				endDate,
				relatedSalesOrderIds: buildOrder.salesOrderId ? [buildOrder.salesOrderId] : [],
				relatedPurchaseRecommendationIds: [],
				relatedShortageKeys: componentShortages
					.filter((shortage) => shortage.relatedBuildOrderIds.includes(buildOrder.id))
					.map((shortage) => shortage.key)
			};
		});

	const committedPurchaseOrders: CommittedPORowViewModel[] = input.planningView.committedPurchaseOrders
		.flatMap((po) =>
			po.lines
				.filter((line) => (line.outstandingQuantity ?? 0) > 0)
				.map((line) => ({
					key: `committed-purchase-order:${line.id}`,
					id: line.id,
					orderLabel: po.orderNumber,
					partId: line.partId,
					partLabel: partLabel(partById, line.partId),
					supplierLabel: po.supplierName ?? String(po.supplierId),
					outstandingQuantity: line.outstandingQuantity ?? 0,
					requiredReceiptDate: line.requiredReceiptDate ?? null,
					status: po.status,
					relatedShortageKeys: componentShortages
						.filter((shortage) => shortage.partId === line.partId)
						.map((shortage) => shortage.key),
					relatedBuildOrderIds: componentShortages
						.filter((shortage) => shortage.partId === line.partId)
						.flatMap((shortage) => shortage.relatedBuildOrderIds)
						.filter((id, index, arr) => arr.indexOf(id) === index)
				}))
		)
		.sort((left, right) => {
			if (!left.requiredReceiptDate && !right.requiredReceiptDate) return 0;
			if (!left.requiredReceiptDate) return 1;
			if (!right.requiredReceiptDate) return -1;
			return compareISODate(left.requiredReceiptDate, right.requiredReceiptDate);
		});

	const buildOrders: BORecommendationRowViewModel[] =
		input.planningView.buildPlan?.recommendations.map((recommendation) => {
			const buckets = [...recommendation.consumedDemandBucketKeys].sort();
			let coverageSummary = buckets.length > 0 ? buckets[0] : '';
			if (buckets.length > 1) {
				coverageSummary = `${buckets[0]} - ${buckets[buckets.length - 1]}`;
			}

			const peggingBreakdown: CockpitSelectionPeggingViewModel[] = [];
			let allocatedQuantity = 0;

			if (input.planningView.fgPlan) {
				for (const bucketKey of buckets) {
					const bucket = input.planningView.fgPlan.buckets.find((b) => b.bucketKey === bucketKey);
					if (bucket && bucket.demand > 0) {
						peggingBreakdown.push({
							label: `Demand ${bucket.bucketKey}`,
							quantity: bucket.demand
						});
						allocatedQuantity += bucket.demand;
					}
				}
			}
			const remnantQuantity = Math.max(0, recommendation.requestedQuantity - allocatedQuantity);

			return {
				key: `build-order:${recommendation.id}`,
				id: recommendation.id,
				orderLabel: recommendation.id,
				bucketKey: recommendation.sourceDemandBucketKey,
				quantity: recommendation.requestedQuantity,
				coverageSummary,
				peggingBreakdown,
				remnantQuantity,
				capacityStart: recommendation.capacityPlannedStartDate,
				capacityFinish: recommendation.capacityPlannedFinishDate,
				materialReadyDate: recommendation.earliestMaterialReadyDate,
				plannedStart: recommendation.plannedStartDate,
				plannedFinish: recommendation.plannedFinishDate,
				status: buildStatus(
					recommendation.plannedStartDate,
					recommendation.plannedFinishDate,
					recommendation.earliestMaterialReadyDate,
					recommendation.delayReasons
				),
				capacityStatus: recommendation.capacityStatus,
				feasibilityStatus: recommendation.feasibilityStatus,
				blockingPartLabels: recommendation.blockingComponentPartIds.map((partId) =>
					partLabel(partById, partId)
				),
				reasonCodes: recommendation.delayReasons,
				relatedSalesOrderIds: recommendation.relatedSalesOrderIds,
				relatedPurchaseRecommendationIds: recommendation.relatedPurchaseRecommendationIds,
				relatedShortageKeys: componentShortages
					.filter((shortage) => shortage.relatedBuildOrderIds.includes(recommendation.id))
					.map((shortage) => shortage.key)
			};
		}) ?? [];

	const demandCoverage = input.planningView.stateGraph?.componentNetting.coverage ?? [];

	const purchaseRecommendations: PORecommendationRowViewModel[] = input.planningView.purchasePlans
		.flatMap((purchasePlan) =>
			purchasePlan.recommendations.map((recommendation) => {
				const coveredBOs = demandCoverage
					.filter((c) => c.consumedSupplyReferenceIds.includes(recommendation.id))
					.map((c) => c.sourceBuildOrderId);
				const distinctBOs = Array.from(new Set(coveredBOs));
				const coverageSummary: string =
					distinctBOs.length === 0 ? 'None' : distinctBOs.length === 1 ? String(distinctBOs[0]) : `${distinctBOs.length} Orders`;

				const peggingBreakdown: CockpitSelectionPeggingViewModel[] = [];
				let allocatedQuantity = 0;

				for (const distinctBO of distinctBOs) {
					const boCoverages = demandCoverage.filter(
						(c) => c.sourceBuildOrderId === distinctBO && c.consumedSupplyReferenceIds.includes(recommendation.id)
					);
					const boQty = boCoverages.reduce((sum, c) => sum + c.demandQuantity, 0);
					
					peggingBreakdown.push({
						label: distinctBO,
						quantity: boQty,
						relatedKey: `build-order:${distinctBO}`
					});
					allocatedQuantity += boQty;
				}
				const remnantQuantity = Math.max(0, recommendation.quantity - allocatedQuantity);

				return {
					key: `purchase-recommendation:${recommendation.id}`,
					id: recommendation.id,
					partId: recommendation.partId,
					partLabel: partLabel(partById, recommendation.partId),
					supplierLabel:
						recommendation.supplierName ?? recommendation.supplierPartId ?? 'Unassigned supplier',
					shortageQuantity: recommendation.shortageQuantity,
					quantity: recommendation.quantity,
					quantityRuleLabels: findQuantityRuleApplicationLabels(
						recommendation.quantityRuleApplications
					),
					coverageSummary,
					peggingBreakdown,
					remnantQuantity,
					requiredReceiptDate: recommendation.requiredReceiptDate,
					projectedReceiptDate: recommendation.projectedReceiptDate,
					orderReleaseDate: recommendation.orderReleaseDate,
					leadTimeDays: recommendation.supplierLeadTimeDays,
					status: purchaseStatus(
						recommendation.projectedReceiptDate,
						recommendation.requiredReceiptDate,
						recommendation.delayReasons
					),
					feasibilityStatus: recommendation.feasibilityStatus,
					reasonCodes: recommendation.delayReasons,
					relatedBuildOrderIds: recommendation.relatedBuildOrderIds,
					relatedSalesOrderIds: recommendation.relatedSalesOrderIds,
					relatedShortageKeys: componentShortages
						.filter(
							(shortage) =>
								shortage.partId === recommendation.partId &&
								recommendation.sourceShortageBucketKeys.includes(shortage.bucketKey)
						)
						.map((shortage) => shortage.key)
				};
			})
		)
		.sort((left, right) => compareISODate(left.requiredReceiptDate, right.requiredReceiptDate));

	const salesOrderImpacts: SOImpactRowViewModel[] =
		input.planningView.salesOrderImpact?.items.map((item) => ({
			key: `sales-order:${item.salesOrderId}`,
			id: item.salesOrderId,
			orderLabel: salesOrderById.get(item.salesOrderId)?.orderNumber ?? item.salesOrderId,
			lineId: item.salesOrderLineId,
			originalDueDate: item.originalDueDate,
			feasibleDueDate: item.feasibleDueDate,
			status: orderStatus(item.feasibleDueDate, item.originalDueDate),
			reasonCodes: item.delayReasons,
			blockingPartLabels: item.blockingComponentPartIds.map((partId) => partLabel(partById, partId)),
			relatedBuildOrderIds: item.impactedByBuildOrderIds,
			relatedPurchaseRecommendationIds: item.impactedByPurchaseRecommendationIds
		})) ?? [];

	const issues: CockpitIssueRowViewModel[] = (input.planningView.issues ?? []).map((issue) => ({
		key: `planning-issue:${issue.id}`,
		id: issue.id,
		label: issue.code,
		summary: issue.message,
		partLabel: issue.partId ? partLabel(partById, issue.partId) : null,
		status: issue.severity === 'error' ? 'blocked' : 'warning',
		reasonCodes: [issue.code],
		relatedBuildOrderIds: issue.buildOrderId ? [issue.buildOrderId] : [],
		relatedSalesOrderIds: issue.salesOrderIds ?? [],
		relatedPurchaseRecommendationIds: issue.purchaseRecommendationId
			? [issue.purchaseRecommendationId]
			: [],
		relatedShortageKeys: componentShortages
			.filter(
				(shortage) =>
					(issue.partId ? shortage.partId === issue.partId : true) &&
					(issue.buildOrderId ? shortage.relatedBuildOrderIds.includes(issue.buildOrderId) : true) &&
					(issue.purchaseRecommendationId
						? shortage.relatedPurchaseRecommendationIds.includes(issue.purchaseRecommendationId)
						: true)
			)
			.map((shortage) => shortage.key)
	}));

	const shortageSummaryCards: CockpitSummaryCard[] = input.planningView.summary
		? [
				{
					id: 'component-shortage',
					label: 'Component Shortage',
					value: input.planningView.summary.totalComponentShortage,
					tone: input.planningView.summary.totalComponentShortage > 0 ? 'danger' : 'neutral'
				},
				{
					id: 'blocked-bo',
					label: 'Blocked BOs',
					value: input.planningView.summary.materialBlockedBuildOrderCount,
					tone: input.planningView.summary.materialBlockedBuildOrderCount > 0 ? 'danger' : 'neutral'
				},
				{
					id: 'delayed-so',
					label: 'Delayed SOs',
					value: input.planningView.summary.delayedSalesOrderCount,
					tone: input.planningView.summary.delayedSalesOrderCount > 0 ? 'danger' : 'neutral'
				}
			]
		: [];

	const committedSalesOrders: CommittedSORowViewModel[] = input.planningView.committedSalesOrders
		.filter((so) => so.status !== 'cancelled' && so.status !== 'fulfilled')
		.map((so) => {
			const targetDate = so.targetDate ?? so.lines[0]?.dueDate ?? null;
			const isLate = targetDate !== null && compareISODate(targetDate, input.today) < 0;

			return {
				key: `committed-sales-order:${so.id}`,
				id: so.id,
				orderLabel: so.orderNumber,
				status: so.status,
				displayStatus: isLate ? 'late' as const : 'on-time' as const,
				targetDate,
				relatedBuildOrderIds: so.lines.flatMap(() => [])
			};
		});

	const projectedBucketKeys = new Set(
		input.projectedDemandEntries
			.filter((e) => e.quantity > 0)
			.map((e) => e.bucketKey)
	);
	const projectedDemandFeasibleWindows: Record<string, ISODateString | null> = {};
	for (const bucketKey of projectedBucketKeys) {
		const coveringBOs = input.planningView.buildPlan?.recommendations.filter(
			(rec) => rec.consumedDemandBucketKeys.includes(bucketKey as DayBucketKey)
		) ?? [];
		const finishDates = coveringBOs
			.map((rec) => rec.plannedFinishDate ?? rec.earliestMaterialReadyDate ?? rec.capacityPlannedFinishDate)
			.filter((d): d is ISODateString => d !== null);
		projectedDemandFeasibleWindows[bucketKey] =
			finishDates.length > 0
				? finishDates.reduce((latest, d) => (compareISODate(d, latest) > 0 ? d : latest))
				: null;
	}

	const componentStockCharts: ComponentStockChartViewModel[] = input.planningView.componentPlans
		.filter((plan) => plan.lines.some((line) => line.grossDemand > 0))
		.map((plan) => buildComponentStockChartViewModel(plan, partById, input.today))
		.sort((left, right) => left.partLabel.localeCompare(right.partLabel));

	return {
		demandTimeline: input.planningView.demandTimeline,
		projectedDemandEntries: input.projectedDemandEntries,
		focusPart,
		scenario: input.planningView.scenario,
		summary: input.planningView.summary,
		fgTransition: buildFGTransitionViewModel({
			fgPlan,
			part: focusPart
		}),
		shortageSummaryCards,
		componentShortages,
		demandCoverage,
		issues,
		committedSalesOrders,
		committedBuildOrders,
		committedPurchaseOrders,
		buildOrders,
		purchaseRecommendations,
		salesOrderImpacts,
		componentStockCharts,
		projectedDemandFeasibleWindows,
		debug: buildPlanningDebugViewModel(input.planningView.stateGraph)
	};
}
