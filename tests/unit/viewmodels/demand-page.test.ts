import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { buildDemandTimelines } from '$lib/services/planning/demand-planner';
import { buildCommittedDataSyncStatus } from '$lib/services/committed-data/sync-status';
import { buildDemandPageViewModel } from '$lib/viewmodels/demand/page';

function createDemandViewModel() {
	const timeline = buildDemandTimelines({
		scenario: baselineScenarioSeed.scenario,
		committedSalesOrders: baselineScenarioSeed.salesOrders,
		projectedDemandEntries: baselineScenarioSeed.projectedDemandEntries
	}).timelines[0];

	return buildDemandPageViewModel({
		timeline,
		part: baselineScenarioSeed.parts[0],
		currentProjectedEntries: baselineScenarioSeed.projectedDemandEntries.map((entry, index) =>
			index === 1 ? { ...entry, quantity: 9 } : entry
		),
		baselineProjectedEntries: baselineScenarioSeed.projectedDemandEntries,
		syncStatus: buildCommittedDataSyncStatus({
			currentState: 'success',
			source: 'live',
			lastAttemptedAt: '2026-04-01T10:00:00Z',
			lastSuccessfulSyncAt: '2026-04-01T10:00:00Z',
			baselineGeneratedAt: '2026-04-01T10:00:00Z',
			baselineFingerprint: 'demo:1'
		}),
		scenarioName: 'Demand Test Scenario',
		hasUnsavedChanges: true,
		lastSavedAt: '2026-04-01T09:00:00Z',
		baselineGeneratedAt: '2026-04-01T10:00:00Z',
		historicalSeries: null,
		trendlineEnabled: false,
		trend: null,
		trendlineProjection: null
	});
}

describe('buildDemandPageViewModel', () => {
	it('combines committed and projected demand into summary metrics and chart data', () => {
		const model = createDemandViewModel();

		expect(model).not.toBeNull();
		expect(model?.summaryMetrics.find((metric) => metric.id === 'committed')?.value).toBe('12');
		expect(model?.summaryMetrics.find((metric) => metric.id === 'projected')?.value).toBe('13');
		expect(model?.summaryMetrics.find((metric) => metric.id === 'total')?.value).toBe('25');
		expect(model?.chart.buckets).toHaveLength(4);
		expect(model?.chart.maxQuantity).toBeGreaterThan(0);
		expect(model?.chart.buckets.some((bucket) => bucket.totalHeightPercent > 0)).toBe(true);
	});

	it('marks weekly overrides against the baseline projection entries', () => {
		const model = createDemandViewModel();
		const overriddenRow = model?.tableRows.find((row) => row.bucketKey === '2026-W16');
		const baselineRow = model?.tableRows.find((row) => row.bucketKey === '2026-W15');

		expect(overriddenRow?.isOverridden).toBe(true);
		expect(overriddenRow?.baselineProjectedQuantity).toBe(3);
		expect(overriddenRow?.projectedQuantity).toBe(9);
		expect(baselineRow?.isOverridden).toBe(false);
		expect(model?.scenarioPanel.overrideCount).toBe(1);
	});
});
