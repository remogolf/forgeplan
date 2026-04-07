import type { PlanningStateGraph } from '$lib/planning/models/state-graph';

export type PlanningDebugStateId =
	| 'raw-inputs'
	| 'demand-timeline'
	| 'fg-netting'
	| 'fg-shortage'
	| 'bo-schedule'
	| 'component-demand'
	| 'component-netting'
	| 'po-schedule'
	| 'feasibility-correction'
	| 'so-outcome';

export interface PlanningDebugBlock {
	id: PlanningDebugStateId;
	label: string;
	data: unknown;
}

export interface PlanningDebugViewModel {
	blocks: PlanningDebugBlock[];
}

export function buildPlanningDebugViewModel(
	stateGraph: PlanningStateGraph | null
): PlanningDebugViewModel {
	if (!stateGraph) {
		return { blocks: [] };
	}

	return {
		blocks: [
			{ id: 'raw-inputs', label: 'Raw Inputs', data: stateGraph.rawInputs },
			{ id: 'demand-timeline', label: 'Demand Timeline', data: stateGraph.demandTimeline },
			{ id: 'fg-netting', label: 'FG Netting', data: stateGraph.fgNetting },
			{ id: 'fg-shortage', label: 'FG Shortage', data: stateGraph.fgShortage },
			{ id: 'bo-schedule', label: 'BO Schedule', data: stateGraph.boSchedule },
			{ id: 'component-demand', label: 'Component Demand', data: stateGraph.componentDemand },
			{ id: 'component-netting', label: 'Component Netting', data: stateGraph.componentNetting },
			{ id: 'po-schedule', label: 'PO Schedule', data: stateGraph.poSchedule },
			{
				id: 'feasibility-correction',
				label: 'Feasibility Correction',
				data: stateGraph.feasibilityCorrection
			},
			{ id: 'so-outcome', label: 'SO Outcome', data: stateGraph.soOutcome }
		]
	};
}
