import { dev } from '$app/environment';
import type { InvenTreeAuthState } from '$lib/services/inventree/auth';
import { loadCommittedSnapshot } from '$lib/services/committed-data/load-committed-snapshot';
import type {
	CommittedDataSnapshot
} from '$lib/services/committed-data/load-committed-snapshot';
import { createMaterialPlanningSeed, type MaterialPlanningSeed } from '$lib/services/planning/create-material-planning-seed';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import type { CommittedDataSyncStatus } from '$lib/services/committed-data/sync-status';
import type { EntityId } from '$lib/types/common';

export interface WorkspaceLayoutData {
	auth: InvenTreeAuthState;
	foundation: CommittedDataFoundation;
	syncStatus: CommittedDataSyncStatus;
}

export interface WorkspacePageData extends WorkspaceLayoutData {
	seed: MaterialPlanningSeed;
}

function logServerTiming(label: string, startedAt: number): void {
	if (!dev) {
		return;
	}

	const duration = Math.round(performance.now() - startedAt);
	console.info(`[perf] ${label} ${duration}ms`);
}

export async function loadWorkspaceLayoutData(): Promise<WorkspaceLayoutData> {
	const startedAt = performance.now();
	const snapshot = await loadCommittedSnapshot({
		includeCompletedBuilds: true,
		includeClosedOrders: true
	});
	logServerTiming('workspace-layout:committed-snapshot', startedAt);

	return {
		auth: snapshot.foundation.auth,
		foundation: snapshot.foundation,
		syncStatus: snapshot.syncStatus
	};
}

export function buildWorkspacePageData(
	layoutData: WorkspaceLayoutData,
	requestedPartId?: EntityId | null
): WorkspacePageData {
	const startedAt = performance.now();
	const seed = createMaterialPlanningSeed(layoutData.foundation, requestedPartId);
	logServerTiming('workspace-page:seed', startedAt);

	return {
		...layoutData,
		seed
	};
}
