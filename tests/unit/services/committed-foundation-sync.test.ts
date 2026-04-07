import { afterEach, describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import {
	loadCommittedSnapshot,
	resetCommittedSnapshotCache
} from '$lib/services/committed-data/load-committed-snapshot';

function createFoundation(generatedAt: string): CommittedDataFoundation {
	return {
		generatedAt,
		auth: {
			baseUrl: 'https://inventree.example.com',
			authenticated: true,
			tokenConfigured: true,
			userName: 'planner'
		},
		salesOrders: baselineScenarioSeed.salesOrders,
		buildOrders: baselineScenarioSeed.committedBuildOrders,
		purchaseOrders: [],
		stockPositions: baselineScenarioSeed.stockPositions,
		parts: baselineScenarioSeed.parts,
		boms: [baselineScenarioSeed.bom],
		supplierParts: [],
		leadTimes: [],
		issues: [],
		capabilityReport: {} as CommittedDataFoundation['capabilityReport']
	};
}

describe('loadCommittedSnapshot', () => {
	afterEach(() => {
		resetCommittedSnapshotCache();
	});

	it('returns a fresh live sync status when committed data loads successfully', async () => {
		const snapshot = await loadCommittedSnapshot({
			now: new Date('2026-04-01T10:00:00Z'),
			loader: async () => createFoundation('2026-04-01T09:30:00Z')
		});

		expect(snapshot.syncStatus).toMatchObject({
			currentState: 'success',
			source: 'live',
			lastSuccessfulSyncAt: '2026-04-01T09:30:00Z',
			isStale: false
		});
	});

	it('falls back to cached baseline and marks it stale when a later sync fails', async () => {
		await loadCommittedSnapshot({
			now: new Date('2026-04-01T10:00:00Z'),
			loader: async () => createFoundation('2026-04-01T09:30:00Z')
		});

		const snapshot = await loadCommittedSnapshot({
			now: new Date('2026-04-01T10:05:00Z'),
			forceRefresh: true,
			loader: async () => {
				throw new Error('boom');
			}
		});

		expect(snapshot.syncStatus).toMatchObject({
			currentState: 'failed',
			source: 'cached',
			lastSuccessfulSyncAt: '2026-04-01T09:30:00Z',
			isStale: true,
			staleReason: 'sync-failed-using-cache'
		});
	});

	it('reuses a fresh cached baseline without invoking the loader again', async () => {
		let loaderCalls = 0;

		await loadCommittedSnapshot({
			now: new Date('2026-04-01T10:00:00Z'),
			loader: async () => {
				loaderCalls += 1;
				return createFoundation('2026-04-01T09:55:00Z');
			}
		});

		const snapshot = await loadCommittedSnapshot({
			now: new Date('2026-04-01T10:05:00Z'),
			loader: async () => {
				loaderCalls += 1;
				return createFoundation('2026-04-01T10:05:00Z');
			}
		});

		expect(loaderCalls).toBe(1);
		expect(snapshot.syncStatus).toMatchObject({
			currentState: 'success',
			source: 'cached',
			lastSuccessfulSyncAt: '2026-04-01T09:55:00Z',
			isStale: false
		});
	});

	it('refreshes again when the cached baseline has aged beyond the stale threshold', async () => {
		let loaderCalls = 0;

		await loadCommittedSnapshot({
			now: new Date('2026-04-01T10:00:00Z'),
			staleAfterMinutes: 30,
			loader: async () => {
				loaderCalls += 1;
				return createFoundation('2026-04-01T09:00:00Z');
			}
		});

		const snapshot = await loadCommittedSnapshot({
			now: new Date('2026-04-01T11:00:00Z'),
			staleAfterMinutes: 30,
			loader: async () => {
				loaderCalls += 1;
				return createFoundation('2026-04-01T10:58:00Z');
			}
		});

		expect(loaderCalls).toBe(2);
		expect(snapshot.syncStatus).toMatchObject({
			currentState: 'success',
			source: 'live',
			lastSuccessfulSyncAt: '2026-04-01T10:58:00Z',
			isStale: false
		});
	});

	it('marks an aged baseline stale even when the latest sync succeeded', async () => {
		const snapshot = await loadCommittedSnapshot({
			now: new Date('2026-04-01T14:00:00Z'),
			loader: async () => createFoundation('2026-04-01T10:00:00Z')
		});

		expect(snapshot.syncStatus).toMatchObject({
			currentState: 'success',
			source: 'live',
			isStale: true,
			staleReason: 'aged-baseline'
		});
	});
});
