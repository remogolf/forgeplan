import { schedulePurchaseOrders } from '$lib/services/planning/po-scheduler';
import type { ComponentNettingState, POScheduleState, RawPlanningInputsState } from '$lib/planning/models/state-graph';

export function runPOScheduler(
	rawInputs: RawPlanningInputsState,
	componentNetting: ComponentNettingState
): POScheduleState {
	if (!rawInputs.scenario) {
		return {
			plans: [],
			issues: []
		};
	}

	const result = schedulePurchaseOrders({
		scenario: rawInputs.scenario,
		componentPlans: componentNetting.plans,
		parts: rawInputs.parts,
		supplierParts: rawInputs.supplierParts,
		leadTimes: rawInputs.leadTimes
	});

	return {
		plans: result.purchasePlans,
		issues: result.issues
	};
}
