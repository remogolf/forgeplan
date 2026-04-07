import { trustConfig } from '$lib/config/app-config';
import {
	loadCommittedFoundation,
	type CommittedDataFoundation,
	type LoadCommittedFoundationOptions
} from '$lib/services/committed-data/load-committed-foundation';
import {
	buildCommittedDataSyncStatus,
	createCommittedBaselineFingerprint,
	sanitizeCommittedSyncError,
	type CommittedDataSyncStatus
} from '$lib/services/committed-data/sync-status';

export interface CommittedDataSnapshot {
	foundation: CommittedDataFoundation;
	syncStatus: CommittedDataSyncStatus;
	loadOptions: LoadCommittedFoundationOptions;
}

export interface LoadCommittedSnapshotOptions extends LoadCommittedFoundationOptions {
	loader?: (options?: LoadCommittedFoundationOptions) => Promise<CommittedDataFoundation>;
	now?: Date;
	staleAfterMinutes?: number;
	forceRefresh?: boolean;
}

let cachedSnapshot: CommittedDataSnapshot | null = null;

export function resetCommittedSnapshotCache(): void {
	cachedSnapshot = null;
}

function optionsMatch(left: LoadCommittedFoundationOptions, right: LoadCommittedFoundationOptions): boolean {
	return (
		left.includeCompletedBuilds === right.includeCompletedBuilds &&
		left.includeClosedOrders === right.includeClosedOrders &&
		left.includeInactiveParts === right.includeInactiveParts &&
		JSON.stringify(left.partIds?.sort()) === JSON.stringify(right.partIds?.sort()) &&
		JSON.stringify(left.bomParentPartIds?.sort()) === JSON.stringify(right.bomParentPartIds?.sort())
	);
}

export async function loadCommittedSnapshot(
	options: LoadCommittedSnapshotOptions = {}
): Promise<CommittedDataSnapshot> {
	const {
		loader = loadCommittedFoundation,
		now = new Date(),
		staleAfterMinutes = trustConfig.committedBaselineStaleAfterMinutes,
		forceRefresh = false,
		...loadOptions
	} = options;
	const lastAttemptedAt = now.toISOString();

	if (cachedSnapshot && !forceRefresh && optionsMatch(cachedSnapshot.loadOptions, loadOptions)) {
		const reusedSyncStatus = buildCommittedDataSyncStatus({
			currentState: 'success',
			source: 'cached',
			lastAttemptedAt: cachedSnapshot.syncStatus.lastAttemptedAt,
			lastSuccessfulSyncAt:
				cachedSnapshot.syncStatus.lastSuccessfulSyncAt ?? cachedSnapshot.foundation.generatedAt,
			baselineGeneratedAt: cachedSnapshot.foundation.generatedAt,
			baselineFingerprint: createCommittedBaselineFingerprint(cachedSnapshot.foundation),
			now,
			staleAfterMinutes
		});

		if (!reusedSyncStatus.isStale) {
			cachedSnapshot = {
				foundation: cachedSnapshot.foundation,
				syncStatus: reusedSyncStatus,
				loadOptions: cachedSnapshot.loadOptions
			};

			return cachedSnapshot;
		}
	}

	try {
		const foundation = await loader(loadOptions);
		const syncStatus = buildCommittedDataSyncStatus({
			currentState: 'success',
			source: 'live',
			lastAttemptedAt,
			lastSuccessfulSyncAt: foundation.generatedAt,
			baselineGeneratedAt: foundation.generatedAt,
			baselineFingerprint: createCommittedBaselineFingerprint(foundation),
			now,
			staleAfterMinutes
		});
		const snapshot = {
			foundation,
			syncStatus,
			loadOptions
		} satisfies CommittedDataSnapshot;

		cachedSnapshot = snapshot;

		return snapshot;
	} catch (error) {
		if (!cachedSnapshot) {
			throw error;
		}

		const fallbackSyncStatus = buildCommittedDataSyncStatus({
			currentState: 'failed',
			source: 'cached',
			lastAttemptedAt,
			lastSuccessfulSyncAt:
				cachedSnapshot.syncStatus.lastSuccessfulSyncAt ?? cachedSnapshot.foundation.generatedAt,
			lastSyncError: sanitizeCommittedSyncError(error),
			baselineGeneratedAt: cachedSnapshot.foundation.generatedAt,
			baselineFingerprint: createCommittedBaselineFingerprint(cachedSnapshot.foundation),
			now,
			staleAfterMinutes
		});

		cachedSnapshot = {
			foundation: cachedSnapshot.foundation,
			syncStatus: fallbackSyncStatus,
			loadOptions: cachedSnapshot.loadOptions
		};

		return cachedSnapshot;
	}
}
