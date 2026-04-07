import type { BOM } from '$lib/domain/inventory/bom';
import type { Part } from '$lib/domain/inventory/part';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { ComponentDemand } from '$lib/domain/planning/component-demand';
import type { ComponentPlan } from '$lib/domain/planning/component-plan';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';
import type { POPlan } from '$lib/domain/planning/po-plan';
import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { SOImpactSummary } from '$lib/domain/planning/so-impact';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import { scheduleBuildOrders } from '$lib/services/planning/bo-scheduler';
import { explodeBuildDemand } from '$lib/services/planning/bom-explosion';
import { netComponentSupply } from '$lib/services/planning/component-netting';
import { buildDemandTimelines } from '$lib/services/planning/demand-planner';
import { runFeasibilityPass } from '$lib/services/planning/feasibility-pass';
import { netFinishedGoods } from '$lib/services/planning/fg-netting';
import { schedulePurchaseOrders } from '$lib/services/planning/po-scheduler';

export interface DemandToBuildSliceInput {
	scenario: Scenario;
	parts: Part[];
	boms: BOM[];
	stockPositions: StockPosition[];
	salesOrders: SalesOrder[];
	projectedDemandEntries: DemandProjectionEntry[];
	committedBuildOrders: BuildOrder[];
	committedPurchaseOrders: PurchaseOrder[];
	supplierParts: SupplierPart[];
	leadTimes: LeadTimeInfo[];
}

export interface DemandToBuildSliceSummary {
	totalCommittedDemand: number;
	totalProjectedDemand: number;
	totalShortage: number;
	totalRecommendedBuildQuantity: number;
	totalComponentShortage: number;
	totalRecommendedPurchaseQuantity: number;
	materialBlockedBuildOrderCount: number;
	delayedSalesOrderCount: number;
}

export interface DemandToBuildSliceOutput {
	demandTimelines: ReturnType<typeof buildDemandTimelines>['timelines'];
	fgPlans: ReturnType<typeof netFinishedGoods>['fgPlans'];
	buildPlans: ReturnType<typeof runFeasibilityPass>['adjustedBuildPlans'];
	componentDemands: ComponentDemand[];
	componentPlans: ComponentPlan[];
	purchasePlans: POPlan[];
	salesOrderImpact: SOImpactSummary;
	planningIssues: PlanningIssue[];
	summary: DemandToBuildSliceSummary;
}

export function runDemandToBuildSlice(input: DemandToBuildSliceInput): DemandToBuildSliceOutput {
	const { timelines } = buildDemandTimelines({
		scenario: input.scenario,
		committedSalesOrders: input.salesOrders,
		projectedDemandEntries: input.projectedDemandEntries
	});
	const { fgPlans } = netFinishedGoods({
		scenario: input.scenario,
		demandTimelines: timelines,
		openingStock: input.stockPositions,
		incomingBuildOrders: input.committedBuildOrders
	});
	const { buildPlans } = scheduleBuildOrders({
		scenario: input.scenario,
		fgPlans,
		committedBuildOrders: input.committedBuildOrders
	});
	const bomExplosion = explodeBuildDemand({
		scenario: input.scenario,
		buildPlans,
		boms: input.boms
	});
	const componentNetting = netComponentSupply({
		scenario: input.scenario,
		componentDemands: bomExplosion.componentDemands,
		stockPositions: input.stockPositions,
		incomingPurchaseOrders: input.committedPurchaseOrders
	});
	const poScheduling = schedulePurchaseOrders({
		scenario: input.scenario,
		componentPlans: componentNetting.componentPlans,
		parts: input.parts,
		supplierParts: input.supplierParts,
		leadTimes: input.leadTimes
	});
	const feasibility = runFeasibilityPass({
		scenario: input.scenario,
		salesOrders: input.salesOrders,
		demandTimelines: timelines,
		fgPlans,
		buildPlans,
		purchasePlans: poScheduling.purchasePlans,
		componentDemands: bomExplosion.componentDemands,
		componentCoverage: componentNetting.demandCoverage,
		stockPositions: input.stockPositions,
		committedPurchaseOrders: input.committedPurchaseOrders,
		planningIssues: [...bomExplosion.issues, ...poScheduling.issues]
	});

	return {
		demandTimelines: timelines,
		fgPlans,
		buildPlans: feasibility.adjustedBuildPlans,
		componentDemands: bomExplosion.componentDemands,
		componentPlans: componentNetting.componentPlans,
		purchasePlans: feasibility.adjustedPurchasePlans,
		salesOrderImpact: feasibility.salesOrderImpact,
		planningIssues: [...bomExplosion.issues, ...poScheduling.issues],
		summary: {
			totalCommittedDemand: timelines.reduce(
				(grandTotal, timeline) =>
					grandTotal +
					timeline.buckets.reduce(
						(innerTotal, bucket) => innerTotal + bucket.committedSalesOrderDemand,
						0
					),
				0
			),
			totalProjectedDemand: timelines.reduce(
				(grandTotal, timeline) =>
					grandTotal +
					timeline.buckets.reduce(
						(innerTotal, bucket) => innerTotal + bucket.projectedSalesOrderDemand,
						0
					),
				0
			),
			totalShortage: fgPlans.reduce(
				(grandTotal, fgPlan) =>
					grandTotal + fgPlan.buckets.reduce((innerTotal, bucket) => innerTotal + bucket.shortage, 0),
				0
			),
			totalRecommendedBuildQuantity: feasibility.adjustedBuildPlans.reduce(
				(grandTotal, buildPlan) =>
					grandTotal +
					buildPlan.recommendations.reduce(
						(innerTotal, recommendation) => innerTotal + recommendation.requestedQuantity,
						0
					),
				0
			),
			totalComponentShortage: componentNetting.componentPlans.reduce(
				(grandTotal, componentPlan) =>
					grandTotal +
					componentPlan.lines.reduce((innerTotal, line) => innerTotal + line.shortage, 0),
				0
			),
			totalRecommendedPurchaseQuantity: feasibility.adjustedPurchasePlans.reduce(
				(grandTotal, purchasePlan) =>
					grandTotal +
					purchasePlan.recommendations.reduce(
						(innerTotal, recommendation) => innerTotal + recommendation.quantity,
						0
					),
				0
			),
			materialBlockedBuildOrderCount: feasibility.adjustedBuildPlans.reduce(
				(total, buildPlan) =>
					total +
					buildPlan.recommendations.filter((recommendation) => !recommendation.materialFeasible).length,
				0
			),
			delayedSalesOrderCount: feasibility.salesOrderImpact.items.filter((item) => !item.onTime).length
		}
	};
}
