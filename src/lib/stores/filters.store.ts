import { writable } from 'svelte/store';
import type { FiltersState } from '$lib/types/ui';

export const initialFiltersState: FiltersState = {
	horizonStart: null,
	horizonEnd: null,
	delayedOnly: false,
	selectedPartIds: [],
	selectedOrderIds: []
};

function createFiltersStore() {
	const { subscribe, set, update } = writable<FiltersState>(initialFiltersState);

	return {
		subscribe,
		reset: () => set(initialFiltersState),
		set: (filters: FiltersState) => set(filters),
		patch: (partial: Partial<FiltersState>) =>
			update((state) => ({
				...state,
				...partial
			}))
	};
}

export const filtersStore = createFiltersStore();
