import { runFeasibilityPass } from '$lib/services/planning/feasibility-pass';
import type {
	BOScheduleState,
	ComponentNettingState,
	DemandTimelineState,
	FeasibilityCorrectionState,
	FGNettingState,
	POScheduleState,
	RawPlanningInputsState,
	SOOutcomeState
} from '$lib/planning/models/state-graph';
import type { BOMExplosionState } from '$lib/planning/engine/bom-explosion';

export function runFeasibilityCorrection(
	rawInputs: RawPlanningInputsState,
	demandTimeline: DemandTimelineState,
	fgNetting: FGNettingState,
	boSchedule: BOScheduleState,
	bomExplosion: BOMExplosionState,
	componentNetting: ComponentNettingState,
	poSchedule: POScheduleState
): FeasibilityCorrectionState {
	if (!rawInputs.scenario) {
		return {
			adjustedBuildPlans: [],
			adjustedPurchasePlans: [],
			salesOrderImpact: {
				scenarioId: 'scenario:none',
				items: []
			},
			issues: []
		};
	}

	const result = runFeasibilityPass({
		scenario: rawInputs.scenario,
		salesOrders: rawInputs.committedSalesOrders,
		demandTimelines: demandTimeline.timelines,
		fgPlans: fgNetting.plans,
		buildPlans: boSchedule.plans,
		purchasePlans: poSchedule.plans,
		componentDemands: bomExplosion.demands,
		componentCoverage: componentNetting.coverage,
		stockPositions: rawInputs.stockPositions,
		committedPurchaseOrders: rawInputs.committedPurchaseOrders,
		planningIssues: [...bomExplosion.issues, ...poSchedule.issues]
	});

	return {
		adjustedBuildPlans: result.adjustedBuildPlans,
		adjustedPurchasePlans: result.adjustedPurchasePlans,
		salesOrderImpact: result.salesOrderImpact,
		issues: [...bomExplosion.issues, ...poSchedule.issues]
	};
}

export function deriveSOOutcomeState(
	feasibilityCorrection: FeasibilityCorrectionState
): SOOutcomeState {
	return {
		summary: feasibilityCorrection.salesOrderImpact
	};
}
