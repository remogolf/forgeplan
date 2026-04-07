import { writable } from 'svelte/store';
import type { PlanningDebugStateId } from '$lib/planning/debug/viewmodel';

export interface PlanningDashboardState {
	showDebug: boolean;
	activeDebugStateId: PlanningDebugStateId | null;
}

const initialState: PlanningDashboardState = {
	showDebug: false,
	activeDebugStateId: null
};

function createPlanningDashboardStore() {
	const { subscribe, update } = writable<PlanningDashboardState>(initialState);

	return {
		subscribe,
		reset: () => update(() => initialState),
		toggleDebug: () =>
			update((state) => ({
				...state,
				showDebug: !state.showDebug,
				activeDebugStateId: !state.showDebug ? state.activeDebugStateId : null
			})),
		setActiveDebugState: (activeDebugStateId: PlanningDebugStateId | null) =>
			update((state) => ({ ...state, activeDebugStateId }))
	};
}

export const planningDashboardStore = createPlanningDashboardStore();
