import { buildWorkspacePageData, loadWorkspaceLayoutData } from '$lib/services/planning/workspace-route-data';
import type { EntityId } from '$lib/types/common';

export async function loadPlanningWorkspace(requestedPartId?: EntityId | null) {
	return buildWorkspacePageData(await loadWorkspaceLayoutData(), requestedPartId);
}
