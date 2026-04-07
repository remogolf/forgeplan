import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { EntityId } from '$lib/types/common';
import type { PlanningStateGraph } from '$lib/planning/models/state-graph';
import { buildRawPlanningInputsState } from '$lib/planning/engine/data-loader';
import { runDemandPlanner } from '$lib/planning/engine/demand-planner';
import { deriveFGShortageState, runFGNetting } from '$lib/planning/engine/fg-netting';
import { runBOScheduler } from '$lib/planning/engine/bo-scheduler';
import { runBOMExplosion } from '$lib/planning/engine/bom-explosion';
import { runComponentNetting } from '$lib/planning/engine/component-netting';
import { runPOScheduler } from '$lib/planning/engine/po-scheduler';
import { deriveSOOutcomeState, runFeasibilityCorrection } from '$lib/planning/engine/feasibility-pass';

export function buildPlanningStateGraph(
	foundation: CommittedDataFoundation,
	options: {
		focusPartId?: EntityId | null;
		scenario?: Scenario | null;
		projectedDemandEntries?: DemandProjectionEntry[];
	} = {}
): PlanningStateGraph {
	const rawInputs = buildRawPlanningInputsState(foundation, options);
	const demandTimeline = runDemandPlanner(rawInputs);
	const fgNetting = runFGNetting(rawInputs, demandTimeline);
	const fgShortage = deriveFGShortageState(fgNetting);
	const boSchedule = runBOScheduler(rawInputs, fgNetting);
	const componentDemand = runBOMExplosion(rawInputs, boSchedule);
	const componentNetting = runComponentNetting(rawInputs, componentDemand);
	const poSchedule = runPOScheduler(rawInputs, componentNetting);
	const feasibilityCorrection = runFeasibilityCorrection(
		rawInputs,
		demandTimeline,
		fgNetting,
		boSchedule,
		componentDemand,
		componentNetting,
		poSchedule
	);
	
	// Collect all issues across the pipeline
	feasibilityCorrection.issues = [
		...fgNetting.issues,
		...componentDemand.issues,
		...poSchedule.issues,
		...feasibilityCorrection.issues
	];

	const soOutcome = deriveSOOutcomeState(feasibilityCorrection);

	const summary =
		rawInputs.scenario === null
			? null
			: {
					totalCommittedDemand: demandTimeline.timelines.reduce(
						(grandTotal, timeline) =>
							grandTotal +
							timeline.buckets.reduce(
								(innerTotal, bucket) => innerTotal + bucket.committedSalesOrderDemand,
								0
							),
						0
					),
					totalProjectedDemand: demandTimeline.timelines.reduce(
						(grandTotal, timeline) =>
							grandTotal +
							timeline.buckets.reduce(
								(innerTotal, bucket) => innerTotal + bucket.projectedSalesOrderDemand,
								0
							),
						0
					),
					totalShortage: fgShortage.totalShortageQuantity,
					totalRecommendedBuildQuantity: feasibilityCorrection.adjustedBuildPlans.reduce(
						(grandTotal, buildPlan) =>
							grandTotal +
							buildPlan.recommendations.reduce(
								(innerTotal, recommendation) => innerTotal + recommendation.requestedQuantity,
								0
							),
						0
					),
					totalComponentShortage: componentNetting.plans.reduce(
						(grandTotal, componentPlan) =>
							grandTotal +
							componentPlan.lines.reduce((innerTotal, line) => innerTotal + line.shortage, 0),
						0
					),
					totalRecommendedPurchaseQuantity: feasibilityCorrection.adjustedPurchasePlans.reduce(
						(grandTotal, purchasePlan) =>
							grandTotal +
							purchasePlan.recommendations.reduce(
								(innerTotal, recommendation) => innerTotal + recommendation.quantity,
								0
							),
						0
					),
					materialBlockedBuildOrderCount: feasibilityCorrection.adjustedBuildPlans.reduce(
						(total, buildPlan) =>
							total +
							buildPlan.recommendations.filter((recommendation) => !recommendation.materialFeasible)
								.length,
						0
					),
					delayedSalesOrderCount:
						feasibilityCorrection.salesOrderImpact.items.filter((item) => !item.onTime).length
				};

	return {
		rawInputs,
		demandTimeline,
		fgNetting,
		fgShortage,
		boSchedule,
		componentDemand,
		componentNetting,
		poSchedule,
		feasibilityCorrection,
		soOutcome,
		summary
	};
}
