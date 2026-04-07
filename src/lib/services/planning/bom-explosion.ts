import type { BOM } from '$lib/domain/inventory/bom';
import type { BOPlan } from '$lib/domain/planning/bo-plan';
import type { ComponentDemand } from '$lib/domain/planning/component-demand';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import { compareISODate, toDayBucketKey } from '$lib/utils/dates';
import { coerceNonNegativeQuantity } from '$lib/utils/numbers';

const ACTIVE_BUILD_ORDER_STATUSES = new Set(['pending', 'released', 'in-progress']);

export interface BOMExplosionInput {
	scenario: Scenario;
	buildPlans: BOPlan[];
	boms: BOM[];
	committedBuildOrders?: BuildOrder[];
}

export interface BOMExplosionOutput {
	componentDemands: ComponentDemand[];
	issues: PlanningIssue[];
}

function calculateDemandQuantity(
	requestedQuantity: number,
	quantityPer: number,
	setupQuantity?: number | null,
	scrapFactor?: number | null,
	roundingMultiple?: number | null
): number {
	const baseQuantity =
		coerceNonNegativeQuantity(requestedQuantity) * coerceNonNegativeQuantity(quantityPer) +
		coerceNonNegativeQuantity(setupQuantity ?? 0);
	const scrapAdjustedQuantity =
		scrapFactor && scrapFactor > 0 ? baseQuantity * (1 + scrapFactor) : baseQuantity;

	if (roundingMultiple && roundingMultiple > 0) {
		return Math.ceil(scrapAdjustedQuantity / roundingMultiple) * roundingMultiple;
	}

	return coerceNonNegativeQuantity(scrapAdjustedQuantity);
}

export function explodeBuildDemand(input: BOMExplosionInput): BOMExplosionOutput {
	const bomByParentPartId = new Map(input.boms.map((bom) => [bom.parentPartId, bom]));
	const componentDemands: ComponentDemand[] = [];
	const issues: PlanningIssue[] = [];

	for (const buildPlan of input.buildPlans) {
		for (const recommendation of buildPlan.recommendations) {
			const bom = bomByParentPartId.get(recommendation.partId);

			if (!bom) {
				issues.push({
					id: `planning-issue:missing-bom:${recommendation.id}`,
					severity: 'error',
					code: 'missing-bom-data',
					message: `No BOM was found for build recommendation ${recommendation.id}.`,
					partId: recommendation.partId,
					buildOrderId: recommendation.id,
					salesOrderIds: recommendation.relatedSalesOrderIds
				});
				continue;
			}

			const requiredDate = recommendation.plannedStartDate ?? recommendation.requestedFinishDate;

			for (const line of bom.lines) {
				if (line.isOptional) {
					continue;
				}

				componentDemands.push({
					id: `component-demand:${recommendation.id}:${line.id}`,
					scenarioId: input.scenario.id,
					componentPartId: line.componentPartId,
					parentPartId: recommendation.partId,
					sourceType: 'planned-build-order',
					sourceBuildOrderId: recommendation.id,
					requiredDate,
					requiredBucketKey: recommendation.sourceDemandBucketKey,
					demandQuantity: calculateDemandQuantity(
						recommendation.requestedQuantity,
						line.quantityPer,
						line.setupQuantity,
						line.scrapFactor,
						line.roundingMultiple
					),
					relatedSalesOrderIds: recommendation.relatedSalesOrderIds
				});
			}
		}
	}

	for (const buildOrder of input.committedBuildOrders ?? []) {
		if (!ACTIVE_BUILD_ORDER_STATUSES.has(buildOrder.status)) {
			continue;
		}

		const requiredDate = buildOrder.plannedStartDate ?? buildOrder.plannedFinishDate;

		if (!requiredDate) {
			continue;
		}

		const bom = bomByParentPartId.get(buildOrder.partId);

		if (!bom) {
			issues.push({
				id: `planning-issue:missing-bom:committed:${buildOrder.id}`,
				severity: 'error',
				code: 'missing-bom-data',
				message: `No BOM was found for committed build order ${buildOrder.orderNumber}.`,
				partId: buildOrder.partId,
				buildOrderId: buildOrder.id,
				salesOrderIds: buildOrder.salesOrderId ? [buildOrder.salesOrderId] : []
			});
			continue;
		}

		const quantity = coerceNonNegativeQuantity(buildOrder.remainingQuantity ?? buildOrder.quantity);
		const requiredBucketKey = toDayBucketKey(requiredDate);

		for (const line of bom.lines) {
			if (line.isOptional) {
				continue;
			}

			componentDemands.push({
				id: `component-demand:committed:${buildOrder.id}:${line.id}`,
				scenarioId: input.scenario.id,
				componentPartId: line.componentPartId,
				parentPartId: buildOrder.partId,
				sourceType: 'committed-build-order',
				sourceBuildOrderId: buildOrder.id,
				requiredDate,
				requiredBucketKey,
				demandQuantity: calculateDemandQuantity(
					quantity,
					line.quantityPer,
					line.setupQuantity,
					line.scrapFactor,
					line.roundingMultiple
				),
				relatedSalesOrderIds: buildOrder.salesOrderId ? [buildOrder.salesOrderId] : []
			});
		}
	}

	componentDemands.sort((left, right) => {
		const dateComparison = compareISODate(left.requiredDate, right.requiredDate);

		if (dateComparison !== 0) {
			return dateComparison;
		}

		return left.id.localeCompare(right.id);
	});

	return {
		componentDemands,
		issues
	};
}
