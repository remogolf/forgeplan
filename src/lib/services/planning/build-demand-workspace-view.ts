import type { Part } from '$lib/domain/inventory/part';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { DemandProjectionEntry, DemandTimeline } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import type { EntityId } from '$lib/types/common';
import type { PlanningFocusOption } from '$lib/types/ui';
import { buildRawPlanningInputsState } from '$lib/planning/engine/data-loader';
import { runDemandPlanner } from '$lib/planning/engine/demand-planner';

export interface DemandWorkspaceView {
	focusOptions: PlanningFocusOption[];
	focusPartId: EntityId | null;
	focusPart: Part | null;
	scenario: Scenario | null;
	projectedDemandEntries: DemandProjectionEntry[];
	demandTimeline: DemandTimeline | null;
	committedSalesOrders: SalesOrder[];
}

export function buildDemandWorkspaceView(
	foundation: CommittedDataFoundation,
	options: {
		focusPartId?: EntityId | null;
		scenario?: Scenario | null;
		projectedDemandEntries?: DemandProjectionEntry[];
	} = {}
): DemandWorkspaceView {
	const rawInputs = buildRawPlanningInputsState(foundation, options);
	const demandTimelineState = runDemandPlanner(rawInputs);

	if (!rawInputs.focusPart || !rawInputs.scenario || !rawInputs.focusPartId) {
		return {
			focusOptions: rawInputs.focusOptions,
			focusPartId: null,
			focusPart: null,
			scenario: null,
			projectedDemandEntries: [],
			demandTimeline: null,
			committedSalesOrders: []
		};
	}

	return {
		focusOptions: rawInputs.focusOptions,
		focusPartId: rawInputs.focusPartId,
		focusPart: rawInputs.focusPart,
		scenario: rawInputs.scenario,
		projectedDemandEntries: rawInputs.projectedDemandEntries,
		demandTimeline: demandTimelineState.focusTimeline,
		committedSalesOrders: rawInputs.committedSalesOrders
	};
}
