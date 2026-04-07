import type { Part } from '$lib/domain/inventory/part';
import type {
	DemandProjectionEntry,
	DemandTimeline,
	HistoricalDemandBucket,
	HistoricalDemandSeries
} from '$lib/domain/planning/demand';
import type { CommittedDataSyncStatus } from '$lib/services/committed-data/sync-status';
import type { DemandTrend } from '$lib/services/planning/compute-demand-trendline';
import type { EntityId, ISODateTimeString, DayBucketKey } from '$lib/types/common';
// DayBucketKey used in trendlineProjection param
import { compareISODate } from '$lib/utils/dates';

export interface DemandSummaryMetricViewModel {
	id: string;
	label: string;
	value: string;
	tone: 'neutral' | 'warning';
}

export interface DemandChartBucketViewModel {
	key: string;
	label: string;
	startDate: string;
	endDate: string;
	committedQuantity: number;
	projectedQuantity: number;
	totalQuantity: number;
	committedHeightPercent: number;
	projectedHeightPercent: number;
	totalHeightPercent: number;
	isOverridden: boolean;
}

export interface HistoricalChartBucketViewModel {
	key: string;
	label: string;
	startDate: string;
	endDate: string;
	actualQuantity: number;
	actualHeightPercent: number;
	orderCount: number;
}

export interface DemandChartViewModel {
	maxQuantity: number;
	buckets: DemandChartBucketViewModel[];
	historicalBuckets: HistoricalChartBucketViewModel[];
	/** Passed through so the chart can recompute trendline SVG after range-filtering. */
	trend: DemandTrend | null;
}

export interface DemandTableRowViewModel {
	entryId: EntityId;
	bucketKey: string;
	startDate: string;
	endDate: string;
	committedQuantity: number;
	baselineProjectedQuantity: number;
	projectedQuantity: number;
	totalQuantity: number;
	isOverridden: boolean;
	overrideLabel: 'Baseline' | 'Manual override';
	committedReferenceLabels: string[];
}

export interface HistoricalTableRowViewModel {
	bucketKey: string;
	startDate: string;
	endDate: string;
	actualQuantity: number;
	orderCount: number;
}

export interface DemandInsightViewModel {
	id: string;
	label: string;
	value: string;
	note: string;
	tone: 'neutral' | 'warning';
}

export interface DemandScenarioPanelViewModel {
	scenarioName: string;
	partLabel: string;
	horizonLabel: string;
	syncLabel: string;
	lastCommittedSyncAt: ISODateTimeString | null;
	hasUnsavedChanges: boolean;
	lastSavedAt: ISODateTimeString | null;
	baselineGeneratedAt: ISODateTimeString | null;
	overrideCount: number;
	sourceLines: string[];
}

export interface DemandPageViewModel {
	partLabel: string;
	summaryMetrics: DemandSummaryMetricViewModel[];
	chart: DemandChartViewModel;
	tableRows: DemandTableRowViewModel[];
	historicalTableRows: HistoricalTableRowViewModel[];
	insights: DemandInsightViewModel[];
	scenarioPanel: DemandScenarioPanelViewModel;
}

function sum(values: number[]): number {
	return values.reduce((total, value) => total + value, 0);
}

function average(values: number[]): number {
	return values.length > 0 ? sum(values) / values.length : 0;
}

function formatQuantity(value: number): string {
	return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function findProjectionEntry(
	entries: DemandProjectionEntry[],
	bucketKey: string
): DemandProjectionEntry | undefined {
	return entries.find((entry) => entry.bucketKey === bucketKey);
}

function buildCommittedReferenceLabels(
	timeline: DemandTimeline,
	bucketKey: string
): string[] {
	return timeline.signals
		.filter((signal) => signal.bucketKey === bucketKey && signal.layer === 'committed-plan')
		.map((signal) => signal.label);
}

function syncLabel(syncStatus: CommittedDataSyncStatus): string {
	if (syncStatus.currentState === 'failed') {
		return 'Committed baseline refresh failed';
	}

	if (syncStatus.isStale) {
		return 'Committed baseline is stale';
	}

	return 'Committed baseline is current';
}

function buildHistoricalChartBuckets(
	historicalBuckets: HistoricalDemandBucket[],
	maxQuantity: number
): HistoricalChartBucketViewModel[] {
	return historicalBuckets.map((bucket) => ({
		key: bucket.bucketKey,
		label: bucket.bucketKey,
		startDate: bucket.startDate,
		endDate: bucket.endDate,
		actualQuantity: bucket.actualQuantity,
		actualHeightPercent: maxQuantity > 0 ? (bucket.actualQuantity / maxQuantity) * 100 : 0,
		orderCount: bucket.orderCount
	}));
}

export function buildDemandPageViewModel(input: {
	timeline: DemandTimeline | null;
	part: Part | null;
	currentProjectedEntries: DemandProjectionEntry[];
	baselineProjectedEntries: DemandProjectionEntry[];
	syncStatus: CommittedDataSyncStatus;
	scenarioName: string;
	hasUnsavedChanges: boolean;
	lastSavedAt: ISODateTimeString | null;
	baselineGeneratedAt: ISODateTimeString | null;
	historicalSeries: HistoricalDemandSeries | null;
	trendlineEnabled: boolean;
	trend: DemandTrend | null;
	trendlineProjection: Map<DayBucketKey, number> | null;
}): DemandPageViewModel | null {
	if (!input.timeline || !input.part) {
		return null;
	}

	const timeline = input.timeline;
	const historicalBuckets = input.historicalSeries?.buckets ?? [];

	const rows = timeline.buckets.map((bucket, index, buckets) => {
		const currentProjectionEntry = findProjectionEntry(input.currentProjectedEntries, bucket.bucket.key);
		const baselineProjectionEntry = findProjectionEntry(input.baselineProjectedEntries, bucket.bucket.key);
		const projectedQuantity = currentProjectionEntry?.quantity ?? bucket.projectedSalesOrderDemand;
		const baselineProjectedQuantity = baselineProjectionEntry?.quantity ?? 0;
		const totalQuantity = bucket.committedSalesOrderDemand + projectedQuantity;
		const isOverridden = projectedQuantity !== baselineProjectedQuantity;
		const overrideLabel: DemandTableRowViewModel['overrideLabel'] = isOverridden
			? 'Manual override'
			: 'Baseline';

		return {
			entryId: currentProjectionEntry?.id ?? `projection:${input.part?.id}:${bucket.bucket.key}`,
			bucketKey: bucket.bucket.key,
			startDate: bucket.bucket.startDate,
			endDate: bucket.bucket.endDate,
			committedQuantity: bucket.committedSalesOrderDemand,
			baselineProjectedQuantity,
			projectedQuantity,
			totalQuantity,
			isOverridden,
			overrideLabel,
			committedReferenceLabels: buildCommittedReferenceLabels(timeline, bucket.bucket.key),
			_sortIndex: index,
			_totalBuckets: buckets.length
		};
	});

	const totalCommittedDemand = sum(rows.map((row) => row.committedQuantity));
	const totalProjectedDemand = sum(rows.map((row) => row.projectedQuantity));
	const totalDemand = sum(rows.map((row) => row.totalQuantity));
	const peakRow =
		rows
			.slice()
			.sort((left, right) => {
				if (right.totalQuantity !== left.totalQuantity) {
					return right.totalQuantity - left.totalQuantity;
				}

				return compareISODate(left.startDate, right.startDate);
			})[0] ?? null;
	const overriddenRows = rows.filter((row) => row.isOverridden);
	const averageWeeklyTotalDemand = average(rows.map((row) => row.totalQuantity));

	// Max quantity spans both historical and future for consistent chart scaling.
	const historicalMax = historicalBuckets.length > 0
		? Math.max(...historicalBuckets.map((b) => b.actualQuantity))
		: 0;
	const futureMax = rows.length > 0 ? Math.max(...rows.map((r) => r.totalQuantity)) : 0;
	const maxQuantity = Math.max(historicalMax, futureMax, 1);

	const chartBuckets: DemandChartBucketViewModel[] = rows.map((row) => {
		const totalHeightPercent = (row.totalQuantity / maxQuantity) * 100;

		return {
			key: row.bucketKey,
			label: row.bucketKey,
			startDate: row.startDate,
			endDate: row.endDate,
			committedQuantity: row.committedQuantity,
			projectedQuantity: row.projectedQuantity,
			totalQuantity: row.totalQuantity,
			committedHeightPercent: (row.committedQuantity / maxQuantity) * 100,
			projectedHeightPercent: (row.projectedQuantity / maxQuantity) * 100,
			totalHeightPercent,
			isOverridden: row.isOverridden
		};
	});

	const zeroDemandRows = rows.filter((row) => row.totalQuantity === 0);
	const spikeRows = rows.filter((row) => row.totalQuantity > averageWeeklyTotalDemand * 1.5 && row.totalQuantity > 0);

	const historicalTableRows: HistoricalTableRowViewModel[] = historicalBuckets.map((bucket) => ({
		bucketKey: bucket.bucketKey,
		startDate: bucket.startDate,
		endDate: bucket.endDate,
		actualQuantity: bucket.actualQuantity,
		orderCount: bucket.orderCount
	}));

	return {
		partLabel: `${input.part.sku} ${input.part.name}`,
		summaryMetrics: [
			{
				id: 'committed',
				label: 'Committed SO demand',
				value: formatQuantity(totalCommittedDemand),
				tone: 'neutral'
			},
			{
				id: 'projected',
				label: 'Projected demand',
				value: formatQuantity(totalProjectedDemand),
				tone: totalProjectedDemand > 0 ? 'warning' : 'neutral'
			},
			{
				id: 'total',
				label: 'Combined demand',
				value: formatQuantity(totalDemand),
				tone: 'neutral'
			},
			{
				id: 'peak',
				label: 'Peak week',
				value: peakRow ? `${peakRow.bucketKey} · ${formatQuantity(peakRow.totalQuantity)}` : 'None',
				tone: peakRow && peakRow.totalQuantity > averageWeeklyTotalDemand ? 'warning' : 'neutral'
			},
			{
				id: 'average',
				label: 'Average weekly total',
				value: formatQuantity(averageWeeklyTotalDemand),
				tone: 'neutral'
			},
			{
				id: 'overrides',
				label: 'Manual overrides',
				value: String(overriddenRows.length),
				tone: overriddenRows.length > 0 ? 'warning' : 'neutral'
			}
		],
		chart: {
			maxQuantity,
			buckets: chartBuckets,
			historicalBuckets: buildHistoricalChartBuckets(historicalBuckets, maxQuantity),
			trend: input.trendlineEnabled ? (input.trend ?? null) : null
		},
		tableRows: rows.map((row) => ({
			entryId: row.entryId,
			bucketKey: row.bucketKey,
			startDate: row.startDate,
			endDate: row.endDate,
			committedQuantity: row.committedQuantity,
			baselineProjectedQuantity: row.baselineProjectedQuantity,
			projectedQuantity: row.projectedQuantity,
			totalQuantity: row.totalQuantity,
			isOverridden: row.isOverridden,
			overrideLabel: row.overrideLabel,
			committedReferenceLabels: row.committedReferenceLabels
		})),
		historicalTableRows,
		insights: [
			{
				id: 'peak-week',
				label: 'Highest demand week',
				value: peakRow ? peakRow.bucketKey : 'None',
				note: peakRow ? `${formatQuantity(peakRow.totalQuantity)} total units drive planning in that week.` : 'No demand in horizon.',
				tone: peakRow && peakRow.totalQuantity > 0 ? 'warning' : 'neutral'
			},
			{
				id: 'zero-weeks',
				label: 'Zero-demand weeks',
				value: String(zeroDemandRows.length),
				note:
					zeroDemandRows.length > 0
						? zeroDemandRows.map((row) => row.bucketKey).join(', ')
						: 'Every visible bucket currently carries demand.',
				tone: 'neutral'
			},
			{
				id: 'spikes',
				label: 'Demand spikes',
				value: String(spikeRows.length),
				note:
					spikeRows.length > 0
						? spikeRows.map((row) => `${row.bucketKey} (${formatQuantity(row.totalQuantity)})`).join(', ')
						: 'No week exceeds 150% of the average total demand.',
				tone: spikeRows.length > 0 ? 'warning' : 'neutral'
			},
			{
				id: 'overrides',
				label: 'Overridden buckets',
				value: String(overriddenRows.length),
				note:
					overriddenRows.length > 0
						? overriddenRows.map((row) => row.bucketKey).join(', ')
						: 'Scenario projected demand still matches the baseline projection.',
				tone: overriddenRows.length > 0 ? 'warning' : 'neutral'
			}
		],
		scenarioPanel: {
			scenarioName: input.scenarioName,
			partLabel: `${input.part.sku} ${input.part.name}`,
			horizonLabel:
				rows.length > 0 ? `${rows[0].startDate} -> ${rows[rows.length - 1].endDate}` : 'Unknown horizon',
			syncLabel: syncLabel(input.syncStatus),
			lastCommittedSyncAt: input.syncStatus.lastSuccessfulSyncAt,
			hasUnsavedChanges: input.hasUnsavedChanges,
			lastSavedAt: input.lastSavedAt,
			baselineGeneratedAt: input.baselineGeneratedAt,
			overrideCount: overriddenRows.length,
			sourceLines: [
				'Committed SO demand comes from the current InvenTree baseline.',
				'Projected demand comes from the editable scenario inputs for this finished good.',
				'Combined demand is committed plus projected demand in each weekly bucket.'
			]
		}
	};
}
