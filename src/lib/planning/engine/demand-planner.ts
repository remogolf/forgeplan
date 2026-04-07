import { buildDemandTimelines } from '$lib/services/planning/demand-planner';
import type { DemandTimelineState, RawPlanningInputsState } from '$lib/planning/models/state-graph';

export function runDemandPlanner(rawInputs: RawPlanningInputsState): DemandTimelineState {
	if (!rawInputs.scenario || !rawInputs.focusPartId) {
		return {
			timelines: [],
			focusTimeline: null
		};
	}

	const timelines = buildDemandTimelines({
		scenario: rawInputs.scenario,
		committedSalesOrders: rawInputs.committedSalesOrders,
		projectedDemandEntries: rawInputs.projectedDemandEntries
	}).timelines;

	return {
		timelines,
		focusTimeline: timelines.find((timeline) => timeline.partId === rawInputs.focusPartId) ?? null
	};
}
