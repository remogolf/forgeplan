import { trustConfig } from '$lib/config/app-config';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import { InvenTreeClientError } from '$lib/services/inventree/client';
import type { ISODateTimeString } from '$lib/types/common';

export type CommittedDataSyncState = 'idle' | 'syncing' | 'success' | 'failed';
export type CommittedDataSyncSource = 'live' | 'cached' | 'none';
export type CommittedDataStaleReason =
	| 'aged-baseline'
	| 'sync-failed-using-cache'
	| 'missing-baseline'
	| null;

export interface CommittedDataSyncStatus {
	currentState: CommittedDataSyncState;
	source: CommittedDataSyncSource;
	lastAttemptedAt: ISODateTimeString | null;
	lastSuccessfulSyncAt: ISODateTimeString | null;
	lastSyncError: string | null;
	baselineGeneratedAt: ISODateTimeString | null;
	baselineFingerprint: string | null;
	freshnessMinutes: number | null;
	isStale: boolean;
	staleReason: CommittedDataStaleReason;
	staleMessage: string | null;
}

function toWholeMinutes(milliseconds: number): number {
	return Math.max(Math.floor(milliseconds / 60_000), 0);
}

function freshnessMinutesFromDate(
	baselineGeneratedAt: ISODateTimeString | null,
	now: Date
): number | null {
	if (!baselineGeneratedAt) {
		return null;
	}

	const timestamp = Date.parse(baselineGeneratedAt);

	if (!Number.isFinite(timestamp)) {
		return null;
	}

	return toWholeMinutes(now.getTime() - timestamp);
}

export function createCommittedBaselineFingerprint(
	foundation: CommittedDataFoundation
): string {
	return [
		foundation.generatedAt,
		foundation.salesOrders.length,
		foundation.buildOrders.length,
		foundation.purchaseOrders.length,
		foundation.stockPositions.length,
		foundation.parts.length,
		foundation.boms.length,
		foundation.supplierParts.length,
		foundation.leadTimes.length,
		foundation.issues.length
	].join(':');
}

export function sanitizeCommittedSyncError(error: unknown): string {
	if (error instanceof InvenTreeClientError) {
		return error.status
			? `Unable to refresh committed baseline data from InvenTree (HTTP ${error.status}).`
			: 'Unable to refresh committed baseline data from InvenTree.';
	}

	if (error instanceof Error && error.message) {
		return 'Unable to refresh committed baseline data from InvenTree.';
	}

	return 'Unable to refresh committed baseline data from InvenTree.';
}

export function buildCommittedDataSyncStatus(input: {
	currentState: CommittedDataSyncState;
	source: CommittedDataSyncSource;
	lastAttemptedAt: ISODateTimeString | null;
	lastSuccessfulSyncAt: ISODateTimeString | null;
	lastSyncError?: string | null;
	baselineGeneratedAt: ISODateTimeString | null;
	baselineFingerprint: string | null;
	now?: Date;
	staleAfterMinutes?: number;
}): CommittedDataSyncStatus {
	const now = input.now ?? new Date();
	const staleAfterMinutes =
		input.staleAfterMinutes ?? trustConfig.committedBaselineStaleAfterMinutes;
	const freshnessMinutes = freshnessMinutesFromDate(input.baselineGeneratedAt, now);
	let staleReason: CommittedDataStaleReason = null;
	let staleMessage: string | null = null;

	if (!input.baselineGeneratedAt) {
		staleReason = 'missing-baseline';
		staleMessage = 'No committed baseline snapshot is currently loaded.';
	} else if (input.currentState === 'failed' && input.source === 'cached') {
		staleReason = 'sync-failed-using-cache';
		staleMessage =
			'Committed data refresh failed. The cockpit is showing the last successful cached baseline.';
	} else if (freshnessMinutes !== null && freshnessMinutes > staleAfterMinutes) {
		staleReason = 'aged-baseline';
		staleMessage = `Committed baseline is older than ${staleAfterMinutes} minutes and should be treated as stale.`;
	}

	return {
		currentState: input.currentState,
		source: input.source,
		lastAttemptedAt: input.lastAttemptedAt,
		lastSuccessfulSyncAt: input.lastSuccessfulSyncAt,
		lastSyncError: input.lastSyncError ?? null,
		baselineGeneratedAt: input.baselineGeneratedAt,
		baselineFingerprint: input.baselineFingerprint,
		freshnessMinutes,
		isStale: staleReason !== null,
		staleReason,
		staleMessage
	};
}
