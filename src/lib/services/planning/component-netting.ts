import type { StockPosition } from '$lib/domain/inventory/stock';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type {
	ComponentDemand,
	ComponentDemandCoverage
} from '$lib/domain/planning/component-demand';
import type { ComponentPlan, ComponentPlanLine } from '$lib/domain/planning/component-plan';
import type { POPlan } from '$lib/domain/planning/po-plan';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { EntityId, ISODateString } from '$lib/types/common';
import { compareISODate } from '$lib/utils/dates';
import { coerceNonNegativeQuantity } from '$lib/utils/numbers';
import { applyQuantityRule } from '$lib/services/planning/rules';

interface ComponentSupplyEvent {
	id: EntityId;
	partId: EntityId;
	availableDate: ISODateString;
	quantityRemaining: number;
	referenceId: EntityId;
	referencePurchaseOrderId: EntityId | null;
	isCommittedInbound: boolean;
}

export interface ComponentNettingInput {
	scenario: Scenario;
	componentDemands: ComponentDemand[];
	stockPositions: StockPosition[];
	incomingPurchaseOrders: PurchaseOrder[];
	plannedPurchasePlans?: POPlan[];
}

export interface ComponentNettingOutput {
	componentPlans: ComponentPlan[];
	demandCoverage: ComponentDemandCoverage[];
}

function bucketContainsDate(
	startDate: ISODateString,
	endDate: ISODateString,
	date: ISODateString
): boolean {
	return compareISODate(startDate, date) <= 0 && compareISODate(date, endDate) <= 0;
}

function findBucketForDate(
	scenario: Scenario,
	date: ISODateString
): Scenario['projectionBuckets'][number] | null {
	const orderedBuckets = scenario.projectionBuckets
		.slice()
		.sort((left, right) => compareISODate(left.startDate, right.startDate));

	for (const bucket of orderedBuckets) {
		if (bucketContainsDate(bucket.startDate, bucket.endDate, date)) {
			return bucket;
		}
	}

	if (!orderedBuckets.length) {
		return null;
	}

	if (compareISODate(date, orderedBuckets[0].startDate) < 0) {
		return orderedBuckets[0];
	}

	return orderedBuckets[orderedBuckets.length - 1];
}

function buildSupplyEvents(input: ComponentNettingInput): Map<EntityId, ComponentSupplyEvent[]> {
	const supplyEventsByPartId = new Map<EntityId, ComponentSupplyEvent[]>();

	for (const stockPosition of input.stockPositions) {
		const availableQuantity = coerceNonNegativeQuantity(stockPosition.quantityAvailable);

		if (availableQuantity <= 0) {
			continue;
		}

		const existing = supplyEventsByPartId.get(stockPosition.partId) ?? [];
		existing.push({
			id: `component-supply:opening:${stockPosition.id}`,
			partId: stockPosition.partId,
			availableDate: input.scenario.horizon.startDate,
			quantityRemaining: availableQuantity,
			referenceId: stockPosition.id,
			referencePurchaseOrderId: null,
			isCommittedInbound: false
		});
		supplyEventsByPartId.set(stockPosition.partId, existing);
	}

	for (const purchaseOrder of input.incomingPurchaseOrders) {
		for (const line of purchaseOrder.lines) {
			const availableDate = line.requiredReceiptDate;
			const outstandingQuantity = coerceNonNegativeQuantity(
				line.outstandingQuantity ?? line.quantity
			);

			if (!availableDate || outstandingQuantity <= 0) {
				continue;
			}

			const existing = supplyEventsByPartId.get(line.partId) ?? [];
			existing.push({
				id: `component-supply:po:${line.id}`,
				partId: line.partId,
				availableDate,
				quantityRemaining: outstandingQuantity,
				referenceId: line.id,
				referencePurchaseOrderId: purchaseOrder.id,
				isCommittedInbound: true
			});
			supplyEventsByPartId.set(line.partId, existing);
		}
	}

	for (const purchasePlan of input.plannedPurchasePlans ?? []) {
		for (const recommendation of purchasePlan.recommendations) {
			const plannedQuantity = coerceNonNegativeQuantity(recommendation.quantity);

			if (!recommendation.projectedReceiptDate || plannedQuantity <= 0) {
				continue;
			}

			const existing = supplyEventsByPartId.get(recommendation.partId) ?? [];
			existing.push({
				id: `component-supply:planned:${recommendation.id}`,
				partId: recommendation.partId,
				availableDate: recommendation.projectedReceiptDate,
				quantityRemaining: plannedQuantity,
				referenceId: recommendation.id,
				referencePurchaseOrderId: recommendation.id,
				isCommittedInbound: false
			});
			supplyEventsByPartId.set(recommendation.partId, existing);
		}
	}

	for (const [partId, supplyEvents] of supplyEventsByPartId.entries()) {
		supplyEvents.sort((left, right) => {
			const dateComparison = compareISODate(left.availableDate, right.availableDate);

			if (dateComparison !== 0) {
				return dateComparison;
			}

			return left.id.localeCompare(right.id);
		});
		supplyEventsByPartId.set(partId, supplyEvents);
	}

	return supplyEventsByPartId;
}

export function netComponentSupply(input: ComponentNettingInput): ComponentNettingOutput {
	const orderedBuckets = input.scenario.projectionBuckets
		.slice()
		.sort((left, right) => compareISODate(left.startDate, right.startDate));
	const supplyEventsByPartId = buildSupplyEvents(input);
	const demandsByPartId = new Map<EntityId, ComponentDemand[]>();

	for (const componentDemand of input.componentDemands) {
		const existing = demandsByPartId.get(componentDemand.componentPartId) ?? [];
		existing.push(componentDemand);
		demandsByPartId.set(componentDemand.componentPartId, existing);
	}

	for (const [partId, demands] of demandsByPartId.entries()) {
		demands.sort((left, right) => {
			const dateComparison = compareISODate(left.requiredDate, right.requiredDate);

			if (dateComparison !== 0) {
				return dateComparison;
			}

			return left.id.localeCompare(right.id);
		});
		demandsByPartId.set(partId, demands);
	}

	const demandCoverage: ComponentDemandCoverage[] = [];
	const componentPlans: ComponentPlan[] = [];

	for (const [partId, partDemands] of demandsByPartId.entries()) {
		const supplyEvents = (supplyEventsByPartId.get(partId) ?? []).map((event) => ({ ...event }));

		for (const demand of partDemands) {
			let remainingDemand = coerceNonNegativeQuantity(demand.demandQuantity);
			let quantityCoveredOnTime = 0;
			let latestConsumedDate: ISODateString | null = null;
			const consumedSupplyReferenceIds: EntityId[] = [];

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
				consumedSupplyReferenceIds.push(supplyEvent.referenceId);

				if (compareISODate(supplyEvent.availableDate, demand.requiredDate) <= 0) {
					quantityCoveredOnTime += consumedQuantity;
				}

				if (!latestConsumedDate || compareISODate(latestConsumedDate, supplyEvent.availableDate) < 0) {
					latestConsumedDate = supplyEvent.availableDate;
				}
			}

			const coverageStatus =
				remainingDemand > 0
					? 'short'
					: latestConsumedDate && compareISODate(latestConsumedDate, demand.requiredDate) > 0
						? 'covered-late'
						: 'covered-on-time';

			demandCoverage.push({
				id: `component-coverage:${demand.id}`,
				scenarioId: demand.scenarioId,
				componentPartId: demand.componentPartId,
				parentPartId: demand.parentPartId,
				sourceBuildOrderId: demand.sourceBuildOrderId,
				requiredDate: demand.requiredDate,
				requiredBucketKey: demand.requiredBucketKey,
				demandQuantity: demand.demandQuantity,
				quantityCoveredOnTime,
				shortageQuantity: Math.max(demand.demandQuantity - quantityCoveredOnTime, 0),
				earliestCoverageDate: remainingDemand <= 0 ? latestConsumedDate : null,
				coverageStatus,
				consumedSupplyReferenceIds,
				relatedSalesOrderIds: demand.relatedSalesOrderIds
			});
		}

			let rollingStock = input.stockPositions
			.filter((stockPosition) => stockPosition.partId === partId)
			.reduce(
				(total, stockPosition) =>
					total + coerceNonNegativeQuantity(stockPosition.quantityAvailable),
				0
			);

		const lines: ComponentPlanLine[] = orderedBuckets.map((bucket) => {
			const bucketDemands = partDemands.filter((demand) => {
				const matchedBucket = findBucketForDate(input.scenario, demand.requiredDate);

				return matchedBucket?.key === bucket.key;
			});
			const bucketSupplyEvents = (supplyEventsByPartId.get(partId) ?? []).filter(
				(event) => event.isCommittedInbound && findBucketForDate(input.scenario, event.availableDate)?.key === bucket.key
			);
			const bucketCoverage = demandCoverage.filter(
				(coverage) =>
					coverage.componentPartId === partId &&
					findBucketForDate(input.scenario, coverage.requiredDate)?.key === bucket.key
			);
			const grossDemand = bucketDemands.reduce(
				(total, demand) => total + coerceNonNegativeQuantity(demand.demandQuantity),
				0
			);
			const incomingCommittedSupply = bucketSupplyEvents.reduce(
				(total, event) => total + event.quantityRemaining,
				0
			);
			const rawShortage = Math.max(grossDemand - (rollingStock + incomingCommittedSupply), 0);

			// Apply Quantity Rules (MOQ, Lot Size, etc.)
			const quantityRule = input.scenario.quantityRules.find((r) => r.partId === partId);
			const quantityAdjustment = applyQuantityRule(rawShortage, quantityRule);
			const requiredPurchaseQuantity = quantityAdjustment.adjustedQuantity;

			const closingStock = Math.max(
				rollingStock + incomingCommittedSupply + requiredPurchaseQuantity - grossDemand,
				0
			);
			const requiredDate =
				bucketDemands
					.map((demand) => demand.requiredDate)
					.sort(compareISODate)[0] ?? bucket.endDate;

			const netAvailabilityStatus =
				rawShortage > 0
					? 'short'
					: bucketCoverage.some((coverage) => coverage.coverageStatus === 'covered-late')
						? 'covered-late'
						: 'covered-on-time';

			const line = {
				id: `component-plan:${partId}:${bucket.key}`,
				componentPartId: partId,
				parentPartId: bucketDemands[0]?.parentPartId ?? partId,
				bucketKey: bucket.key,
				startDate: bucket.startDate,
				endDate: bucket.endDate,
				grossDemand,
				openingStock: rollingStock,
				incomingCommittedSupply,
				shortage: rawShortage,
				requiredPurchaseQuantity,
				closingStock,
				requiredDate,
				netAvailabilityStatus,
				sourceBuildOrderIds: Array.from(
					new Set(bucketDemands.map((demand) => demand.sourceBuildOrderId))
				),
				relatedSalesOrderIds: Array.from(
					new Set(bucketDemands.flatMap((demand) => demand.relatedSalesOrderIds))
				),
				relatedPurchaseOrderIds: Array.from(
					new Set(
						bucketSupplyEvents
							.map((event) => event.referencePurchaseOrderId)
							.filter((purchaseOrderId): purchaseOrderId is EntityId => Boolean(purchaseOrderId))
					)
				),
				sourceBucketKey: bucketDemands[0]?.requiredBucketKey ?? bucket.key
			} satisfies ComponentPlanLine;

			rollingStock = closingStock;

			return line;
		});

		componentPlans.push({
			scenarioId: input.scenario.id,
			componentPartId: partId,
			lines
		});
	}

	componentPlans.sort((left, right) => left.componentPartId.localeCompare(right.componentPartId));
	demandCoverage.sort((left, right) => {
		const dateComparison = compareISODate(left.requiredDate, right.requiredDate);

		if (dateComparison !== 0) {
			return dateComparison;
		}

		return left.id.localeCompare(right.id);
	});

	return {
		componentPlans,
		demandCoverage
	};
}
