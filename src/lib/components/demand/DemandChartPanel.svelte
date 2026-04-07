<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type {
		DemandChartBucketViewModel,
		DemandChartViewModel,
		HistoricalChartBucketViewModel
	} from '$lib/viewmodels/demand/page';

	let { chart } = $props<{ chart: DemandChartViewModel | null }>();

	type ZoomLevel = 'compact' | 'normal' | 'wide';
	const COL_WIDTHS: Record<ZoomLevel, string> = {
		compact: '3.5rem',
		normal: '5rem',
		wide: '7.5rem'
	};

	let zoom = $state<ZoomLevel>('normal');
	let rangeStart = $state<string | null>(null);
	let rangeEnd = $state<string | null>(null);

	// All week keys in chronological order across hist + future.
	const allKeys = $derived.by(() => {
		if (!chart) return [] as string[];
		return [
			...chart.historicalBuckets.map((b: HistoricalChartBucketViewModel) => b.key),
			...chart.buckets.map((b: DemandChartBucketViewModel) => b.key)
		];
	});

	// Reset range whenever the underlying chart data changes.
	$effect(() => {
		const keys = allKeys;
		rangeStart = keys[0] ?? null;
		rangeEnd = keys[keys.length - 1] ?? null;
	});

	const visibleHistorical = $derived.by((): HistoricalChartBucketViewModel[] => {
		if (!chart) return [];
		return chart.historicalBuckets.filter(
			(b: HistoricalChartBucketViewModel) => (!rangeStart || b.key >= rangeStart) && (!rangeEnd || b.key <= rangeEnd)
		);
	});

	const visibleFuture = $derived.by((): DemandChartBucketViewModel[] => {
		if (!chart) return [];
		return chart.buckets.filter(
			(b: DemandChartBucketViewModel) => (!rangeStart || b.key >= rangeStart) && (!rangeEnd || b.key <= rangeEnd)
		);
	});

	const totalColumns = $derived(visibleHistorical.length + visibleFuture.length);

	function xPct(index: number, total: number): number {
		return total <= 1 ? 50 : (index / (total - 1)) * 100;
	}

	// Total-demand polyline: spans future buckets only (historical have no total demand).
	const totalLinePoints = $derived.by((): string => {
		return visibleFuture
			.map((b, i) => {
				const x = xPct(visibleHistorical.length + i, totalColumns);
				const y = 100 - b.totalHeightPercent;
				return `${x},${y}`;
			})
			.join(' ');
	});

	// Trendline polyline: spans all visible buckets (hist + future).
	const trendlinePoints = $derived.by((): string | null => {
		if (!chart?.trend) return null;
		const { slope, intercept, sampleCount } = chart.trend;
		const maxQ = chart.maxQuantity;
		const allFull = chart.historicalBuckets;

		const points: string[] = [];
		let col = 0;

		for (const b of visibleHistorical) {
			const origIdx = allFull.findIndex((h: HistoricalChartBucketViewModel) => h.key === b.key);
			const rawY = slope * origIdx + intercept;
			const y = 100 - (Math.max(0, rawY) / maxQ) * 100;
			points.push(`${xPct(col, totalColumns)},${y}`);
			col++;
		}

		const allFutureFull = chart.buckets;
		for (const b of visibleFuture) {
			const origIdx = allFutureFull.findIndex((f: DemandChartBucketViewModel) => f.key === b.key);
			const rawY = slope * (sampleCount + origIdx) + intercept;
			const y = 100 - (Math.max(0, rawY) / maxQ) * 100;
			points.push(`${xPct(col, totalColumns)},${y}`);
			col++;
		}

		return points.join(' ');
	});

	const isEmpty = $derived(
		!chart || (chart.buckets.length === 0 && chart.historicalBuckets.length === 0)
	);
</script>

<div class="chart-panel">
<SectionCard
	title="Demand Curve"
	description="Committed SO demand, projected scenario demand, and the combined weekly demand curve."
	eyebrow="Chart"
>
	{#if isEmpty}
		<EmptyState title="No demand buckets" message="No demand horizon is available for the selected finished good." />
	{:else}
		<div class="chart-controls">
			<div class="legend">
				{#if chart!.historicalBuckets.length > 0}
					<span><i class="swatch swatch--historical"></i>Historical SO</span>
				{/if}
				<span><i class="swatch swatch--committed"></i>Committed SO</span>
				<span><i class="swatch swatch--projected"></i>Projected</span>
				<span><i class="swatch swatch--total"></i>Total</span>
				{#if chart!.trend}
					<span><i class="swatch swatch--trendline"></i>Trendline</span>
				{/if}
			</div>

			<div class="toolbar">
				<div class="range-controls">
					<label>
						<span class="label-text">From</span>
						<select
							value={rangeStart}
							onchange={(e) => { rangeStart = (e.currentTarget as HTMLSelectElement).value; }}
						>
							{#each allKeys as key}
								<option value={key}>{key}</option>
							{/each}
						</select>
					</label>
					<label>
						<span class="label-text">To</span>
						<select
							value={rangeEnd}
							onchange={(e) => { rangeEnd = (e.currentTarget as HTMLSelectElement).value; }}
						>
							{#each allKeys as key}
								<option value={key}>{key}</option>
							{/each}
						</select>
					</label>
				</div>

				<div class="zoom-controls" role="group" aria-label="Zoom level">
					{#each (['compact', 'normal', 'wide'] as ZoomLevel[]) as level}
						<button
							type="button"
							class:active={zoom === level}
							onclick={() => { zoom = level; }}
						>
							{level === 'compact' ? 'Compact' : level === 'normal' ? 'Normal' : 'Wide'}
						</button>
					{/each}
				</div>
			</div>
		</div>

		<!-- overflow: hidden contains the scroll within this card -->
		<div class="chart-outer">
			<div class="chart-scroll">
				<div class="chart-shell" style:--col-width={COL_WIDTHS[zoom]}>
					<svg class="chart-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
						{#if totalLinePoints}
							<polyline class="total-line" points={totalLinePoints} />
						{/if}
						{#if trendlinePoints}
							<polyline class="trend-line" points={trendlinePoints} />
						{/if}
					</svg>

					<div class="chart-grid">
						{#each visibleHistorical as bucket}
							<div class="chart-column chart-column--historical">
								<div class="chart-column__plot">
									<div class="bar-stack">
										<div
											class="bar bar--historical"
											style:height={`${bucket.actualHeightPercent}%`}
											title={`Historical actual ${bucket.actualQuantity}`}
										></div>
									</div>
								</div>
								<div class="chart-column__meta">
									<strong>{bucket.label}</strong>
									<span>{bucket.actualQuantity}</span>
								</div>
							</div>
						{/each}

						{#if visibleHistorical.length > 0 && visibleFuture.length > 0}
							<div class="chart-divider" aria-hidden="true"></div>
						{/if}

						{#each visibleFuture as bucket}
							<div class:chart-column={true} class:chart-column--override={bucket.isOverridden}>
								<div class="chart-column__plot">
									<div class="bar-stack">
										<div
											class="bar bar--projected"
											style:height={`${bucket.projectedHeightPercent}%`}
											title={`Projected ${bucket.projectedQuantity}`}
										></div>
										<div
											class="bar bar--committed"
											style:height={`${bucket.committedHeightPercent}%`}
											title={`Committed ${bucket.committedQuantity}`}
										></div>
									</div>
									<div
										class="total-dot"
										style:bottom={`${bucket.totalHeightPercent}%`}
										title={`Total ${bucket.totalQuantity}`}
									></div>
								</div>
								<div class="chart-column__meta">
									<strong>{bucket.label}</strong>
									<span>{bucket.totalQuantity}</span>
								</div>
							</div>
						{/each}
					</div>
				</div>
			</div>
		</div>
	{/if}
</SectionCard>
</div>

