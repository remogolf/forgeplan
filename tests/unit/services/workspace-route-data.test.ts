import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import {
	buildWorkspacePageData,
	type WorkspaceLayoutData
} from '$lib/services/planning/workspace-route-data';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import { buildCommittedDataSyncStatus } from '$lib/services/committed-data/sync-status';

function createFoundation(): CommittedDataFoundation {
	return {
		generatedAt: '2026-04-01T10:00:00Z',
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

describe('buildWorkspacePageData', () => {
	it('reuses layout-level baseline data and only derives route seed state', () => {
		const layoutData: WorkspaceLayoutData = {
			auth: createFoundation().auth,
			foundation: createFoundation(),
			syncStatus: buildCommittedDataSyncStatus({
				currentState: 'success',
				source: 'live',
				lastAttemptedAt: '2026-04-01T10:00:00Z',
				lastSuccessfulSyncAt: '2026-04-01T10:00:00Z',
				baselineGeneratedAt: '2026-04-01T10:00:00Z',
				baselineFingerprint: 'demo:1'
			})
		};

		const pageData = buildWorkspacePageData(layoutData, 'part:fg-1000');

		expect(pageData.foundation).toBe(layoutData.foundation);
		expect(pageData.syncStatus).toBe(layoutData.syncStatus);
		expect(pageData.seed.focusPartId).toBe('part:fg-1000');
		expect(pageData.seed.focusOptions.length).toBeGreaterThan(0);
	});
});
