import type { EntityId, ISODateString } from '$lib/types/common';

export type AppRouteId = 'home' | 'cockpit' | 'demand' | 'builds' | 'purchasing' | 'settings';
export type NavigationGroupId = 'primary' | 'secondary';

export interface AppNavigationItem {
	id: AppRouteId;
	group: NavigationGroupId;
	label: string;
	href: string;
	description: string;
}

export interface RoutePageMeta {
	id: AppRouteId;
	title: string;
	summary: string;
}

export interface PlanningFocusOption {
	id: EntityId;
	sku: string;
	name: string;
	componentCount: number;
	openSalesLineCount: number;
}

export interface AppBanner {
	title: string;
	body: string;
	tone: 'info' | 'warning';
}

export interface FiltersState {
	horizonStart: ISODateString | null;
	horizonEnd: ISODateString | null;
	delayedOnly: boolean;
	selectedPartIds: EntityId[];
	selectedOrderIds: EntityId[];
}
