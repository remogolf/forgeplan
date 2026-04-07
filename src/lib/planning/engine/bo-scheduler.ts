import { scheduleBuildOrders } from '$lib/services/planning/bo-scheduler';
import type { BOScheduleState, FGNettingState, RawPlanningInputsState } from '$lib/planning/models/state-graph';

export function runBOScheduler(
	rawInputs: RawPlanningInputsState,
	fgNetting: FGNettingState
): BOScheduleState {
	if (!rawInputs.scenario) {
		return {
			plans: [],
			focusPlan: null
		};
	}

	const plans = scheduleBuildOrders({
		scenario: rawInputs.scenario,
		fgPlans: fgNetting.plans,
		committedBuildOrders: rawInputs.committedBuildOrders
	}).buildPlans;

	return {
		plans,
		focusPlan: plans.find((plan) => plan.partId === rawInputs.focusPartId) ?? null
	};
}
