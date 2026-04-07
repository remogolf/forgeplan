import type { AppNavigationItem, AppRouteId, RoutePageMeta } from '$lib/types/ui';

export const appMeta = {
	name: 'ForgePlan3',
	productLabel: 'Planning Dashboard',
	tagline: 'Demand, stock, build, and buy planning on top of InvenTree'
} as const;

export const trustConfig = {
	committedBaselineStaleAfterMinutes: 120
} as const;

export const planningBackbone = [
	'SO demand',
	'FG shortage',
	'BO scheduling',
	'component demand',
	'PO scheduling',
	'feasibility correction',
	'adjusted BO dates',
	'adjusted SO dates'
] as const;

export const appNavigation: AppNavigationItem[] = [
	{
		id: 'home',
		group: 'secondary',
		label: 'Home',
		href: '/',
		description: 'Quick start and product scope.'
	},
	{
		id: 'cockpit',
		group: 'primary',
		label: 'Cockpit',
		href: '/cockpit',
		description: 'Main planning worksheet.'
	},
	{
		id: 'settings',
		group: 'secondary',
		label: 'Settings',
		href: '/settings',
		description: 'Support and configuration.'
	}
];

export const pageMeta: Record<AppRouteId, RoutePageMeta> = {
	home: {
		id: 'home',
		title: 'Home',
		summary: 'Purpose, planning chain, and implementation rules.'
	},
	cockpit: {
		id: 'cockpit',
		title: 'Cockpit',
		summary: 'One-page planning worksheet.'
	},
	demand: {
		id: 'demand',
		title: 'Demand',
		summary: 'Redirects to the demand section inside the cockpit worksheet.'
	},
	builds: {
		id: 'builds',
		title: 'Builds',
		summary: 'Build recommendations reference page.'
	},
	purchasing: {
		id: 'purchasing',
		title: 'Purchasing',
		summary: 'Purchase recommendations reference page.'
	},
	settings: {
		id: 'settings',
		title: 'Settings',
		summary: 'App setup and support controls.'
	}
};
