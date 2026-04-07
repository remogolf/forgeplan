import type { LayoutServerLoad } from './$types';
import { buildWorkspacePageData } from '$lib/services/planning/workspace-route-data';

export const load = (async ({ url, parent }) => {
	const requestedPartId = url.searchParams.get('part');
	return buildWorkspacePageData(await parent(), requestedPartId);
}) satisfies LayoutServerLoad;
