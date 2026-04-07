import { writable } from 'svelte/store';
import type { AppBanner, AppRouteId } from '$lib/types/ui';

export interface AppStoreState {
	activeRouteId: AppRouteId;
	sideNavOpen: boolean;
	banner: AppBanner | null;
}

export const initialAppStoreState: AppStoreState = {
	activeRouteId: 'home',
	sideNavOpen: true,
	banner: null
};

function createAppStore() {
	const { subscribe, set, update } = writable<AppStoreState>(initialAppStoreState);

	return {
		subscribe,
		reset: () => set(initialAppStoreState),
		setActiveRoute: (activeRouteId: AppRouteId) =>
			update((state) => ({ ...state, activeRouteId })),
		openSideNav: () => update((state) => ({ ...state, sideNavOpen: true })),
		closeSideNav: () => update((state) => ({ ...state, sideNavOpen: false })),
		setBanner: (banner: AppBanner | null) => update((state) => ({ ...state, banner }))
	};
}

export const appStore = createAppStore();
