import { writable, derived } from 'svelte/store';

export type SelectionType = 'so' | 'bo' | 'po' | 'shortage' | 'issue' | 'timeline';

export interface SelectionState {
	selectedKey: string | null;
	type: SelectionType | null;
	id: string | null;
}

const initialState: SelectionState = {
	selectedKey: null,
	type: null,
	id: null
};

function parseKey(key: string | null): { type: SelectionType | null; id: string | null } {
	if (!key) return { type: null, id: null };
	const [typePrefix, ...rest] = key.split(':');
	const id = rest.join(':');

	const typeMap: Record<string, SelectionType> = {
		'sales-order': 'so',
		'build-order': 'bo',
		'purchase-recommendation': 'po',
		'component-shortage': 'shortage',
		'planning-issue': 'issue',
		'timeline-item': 'timeline'
	};

	return {
		type: typeMap[typePrefix] || null,
		id: id || null
	};
}

function createSelectionStore() {
	const { subscribe, set, update } = writable<SelectionState>(initialState);

	return {
		subscribe,
		select: (key: string | null) => {
			if (!key) {
				set(initialState);
				return;
			}
			const { type, id } = parseKey(key);
			set({ selectedKey: key, type, id });
		},
		toggle: (key: string) =>
			update((state) => {
				if (state.selectedKey === key) {
					return initialState;
				}
				const { type, id } = parseKey(key);
				return { selectedKey: key, type, id };
			}),
		reset: () => set(initialState)
	};
}

export const selectionStore = createSelectionStore();

/**
 * Derived store to check if a specific key is selected
 */
export const isSelected = (key: string) => derived(selectionStore, ($s) => $s.selectedKey === key);
