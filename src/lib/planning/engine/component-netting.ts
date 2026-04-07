import { netComponentSupply } from '$lib/services/planning/component-netting';
import type {
	ComponentDemandState,
	ComponentNettingState,
	RawPlanningInputsState
} from '$lib/planning/models/state-graph';

export function runComponentNetting(
	rawInputs: RawPlanningInputsState,
	componentDemand: ComponentDemandState
): ComponentNettingState {
	if (!rawInputs.scenario) {
		return {
			plans: [],
			coverage: []
		};
	}

	const result = netComponentSupply({
		scenario: rawInputs.scenario,
		componentDemands: componentDemand.demands,
		stockPositions: rawInputs.stockPositions,
		incomingPurchaseOrders: rawInputs.committedPurchaseOrders
	});

	return {
		plans: result.componentPlans,
		coverage: result.demandCoverage
	};
}
