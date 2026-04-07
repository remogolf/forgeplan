import { explodeBuildDemand } from '$lib/services/planning/bom-explosion';
import type { BOScheduleState, ComponentDemandState, RawPlanningInputsState } from '$lib/planning/models/state-graph';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';

export interface BOMExplosionState extends ComponentDemandState {
	issues: PlanningIssue[];
}

export function runBOMExplosion(
	rawInputs: RawPlanningInputsState,
	boSchedule: BOScheduleState
): BOMExplosionState {
	if (!rawInputs.scenario) {
		return {
			demands: [],
			issues: []
		};
	}

	const result = explodeBuildDemand({
		scenario: rawInputs.scenario,
		buildPlans: boSchedule.plans,
		boms: rawInputs.boms,
		committedBuildOrders: rawInputs.committedBuildOrders
	});

	return {
		demands: result.componentDemands,
		issues: result.issues
	};
}
