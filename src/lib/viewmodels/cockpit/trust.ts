import type { CommittedDataSyncStatus } from '$lib/services/committed-data/sync-status';

export interface SyncStatusViewModel {
	label: string;
	tone: 'neutral' | 'warning' | 'danger';
	currentState: CommittedDataSyncStatus['currentState'];
	source: CommittedDataSyncStatus['source'];
	lastAttemptedAt: string | null;
	lastSuccessfulSyncAt: string | null;
	lastSyncError: string | null;
	freshnessLabel: string;
	baselineFingerprint: string | null;
	isStale: boolean;
	message: string | null;
}
