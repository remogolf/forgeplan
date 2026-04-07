import type { Part } from '$lib/domain/inventory/part';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { BOPlan } from '$lib/domain/planning/bo-plan';
import type { ComponentPlan } from '$lib/domain/planning/component-plan';
import type { DemandProjectionEntry, DemandTimeline } from '$lib/domain/planning/demand';
import type { FGPlan } from '$lib/domain/planning/fg-plan';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';
import type { POPlan } from '$lib/domain/planning/po-plan';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { SOImpactSummary } from '$lib/domain/planning/so-impact';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import type { EntityId } from '$lib/types/common';
import type { PlanningFocusOption } from '$lib/types/ui';
import type { DemandToBuildSliceSummary } from '$lib/services/planning/demand-to-build-slice';
import { applyScenarioScheduleOverrides } from '$lib/services/planning/apply-schedule-overrides';
import type { PlanningStateGraph } from '$lib/planning/models/state-graph';
import { buildPlanningStateGraph } from '$lib/planning/engine/pipeline';

export interface MaterialPlanningCockpitView {
	focusOptions: PlanningFocusOption[];
	focusPartId: EntityId | null;
	focusPart: Part | null;
	scenario: Scenario | null;
	projectedDemandEntries: DemandProjectionEntry[];
	demandTimeline: DemandTimeline | null;
	fgPlan: FGPlan | null;
	buildPlan: BOPlan | null;
	componentPlans: ComponentPlan[];
	purchasePlans: POPlan[];
	salesOrderImpact: SOImpactSummary | null;
	committedSalesOrders: SalesOrder[];
	committedBuildOrders: BuildOrder[];
	committedPurchaseOrders: PurchaseOrder[];
	summary: DemandToBuildSliceSummary | null;
	issues: PlanningIssue[];
	stateGraph: PlanningStateGraph | null;
}

export function buildMaterialPlanningCockpitView(
	foundation: CommittedDataFoundation,
	options: {
		focusPartId?: EntityId | null;
		scenario?: Scenario | null;
		projectedDemandEntries?: DemandProjectionEntry[];
	} = {}
): MaterialPlanningCockpitView {
	const stateGraph = buildPlanningStateGraph(foundation, options);

	if (!stateGraph.rawInputs.focusPart || !stateGraph.rawInputs.scenario) {
		return {
			focusOptions: stateGraph.rawInputs.focusOptions,
			focusPartId: null,
			focusPart: null,
			scenario: null,
			projectedDemandEntries: [],
			demandTimeline: null,
			fgPlan: null,
			buildPlan: null,
			componentPlans: [],
			purchasePlans: [],
			salesOrderImpact: null,
			committedSalesOrders: [],
			committedBuildOrders: [],
			committedPurchaseOrders: [],
			summary: null,
			issues: [],
			stateGraph
		};
	}

	const view = {
		focusOptions: stateGraph.rawInputs.focusOptions,
		focusPartId: stateGraph.rawInputs.focusPartId,
		focusPart: stateGraph.rawInputs.focusPart,
		scenario: stateGraph.rawInputs.scenario,
		projectedDemandEntries: stateGraph.rawInputs.projectedDemandEntries,
		demandTimeline: stateGraph.demandTimeline.focusTimeline,
		fgPlan: stateGraph.fgNetting.focusPlan,
		buildPlan: stateGraph.feasibilityCorrection.adjustedBuildPlans.find(
			(buildPlan) => buildPlan.partId === stateGraph.rawInputs.focusPartId
		) ?? null,
		componentPlans: stateGraph.componentNetting.plans,
		purchasePlans: stateGraph.feasibilityCorrection.adjustedPurchasePlans.filter((purchasePlan) =>
			stateGraph.componentNetting.plans.some(
				(componentPlan) => componentPlan.componentPartId === purchasePlan.partId
			)
		),
		salesOrderImpact: stateGraph.soOutcome.summary,
		committedSalesOrders: stateGraph.rawInputs.committedSalesOrders,
		committedBuildOrders: stateGraph.rawInputs.committedBuildOrders,
		committedPurchaseOrders: stateGraph.rawInputs.committedPurchaseOrders,
		summary: stateGraph.summary,
		issues: stateGraph.feasibilityCorrection.issues,
		stateGraph
	};

	return applyScenarioScheduleOverrides(view, stateGraph.rawInputs.scenario);
}


