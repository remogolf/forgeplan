<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { Part } from '$lib/domain/inventory/part';
	import type { DemandProjectionEntry, DemandTimeline } from '$lib/domain/planning/demand';
	import type { ISODateString } from '$lib/types/common';

	let {
		timeline = null,
		projectedDemandEntries = [],
		feasibleWindowByBucket = {},
		part = null,
		collapsible = false,
		onProjectionQuantityChange = () => undefined
	} = $props<{
		timeline?: DemandTimeline | null;
		projectedDemandEntries?: DemandProjectionEntry[];
		feasibleWindowByBucket?: Record<string, ISODateString | null>;
		part?: Part | null;
		collapsible?: boolean;
		onProjectionQuantityChange?: (entryId: string, quantity: number) => void;
	}>();

	function findProjectionEntry(bucketKey: string): DemandProjectionEntry | undefined {
		return projectedDemandEntries.find((entry: DemandProjectionEntry) => entry.bucketKey === bucketKey);
	}

	function formatDateLabel(bucketKey: string): string {
		return new Date(bucketKey).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	const hasFeasibleWindows = $derived(
		Object.values(feasibleWindowByBucket).some((d) => d !== null)
	);

	function formatFeasibleDate(date: ISODateString | null | undefined): string {
		if (!date) return '—';
		return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	function isFeasibleDateLate(date: ISODateString | null | undefined, bucketEndDate: string): boolean {
		if (!date) return false;
		return date > bucketEndDate;
	}
</script>

<SectionCard
	title="Demand Inputs"
	description="Manual daily projection drives the first vertical slice. Update projected demand and inspect the downstream FG, BO, and SO effects."
	eyebrow="Scenario Layer"
	{collapsible}
>
	{#if !timeline || !part}
		<EmptyState
			title="No demand timeline"
			message="The current cockpit slice needs a finished-good demand timeline to render manual projections."
		/>
	{:else}
		<p class="panel-copy">
			<strong>{part.sku}</strong> {part.name}
			<span class="week-count">{timeline.buckets.length} days</span>
		</p>

		<div class="table-wrap">
			<table class="table">
				<thead>
					<tr>
						<th>Day</th>
						<th>Committed SO</th>
						<th>Projected SO</th>
						<th>Total Demand</th>
						{#if hasFeasibleWindows}
							<th>Feasible Delivery</th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#each timeline.buckets as demandBucket (demandBucket.bucket.key)}
						{@const projectionEntry = findProjectionEntry(demandBucket.bucket.key)}
						{@const feasibleDate = feasibleWindowByBucket[demandBucket.bucket.key] ?? null}
						<tr>
							<td>
								<strong>{formatDateLabel(demandBucket.bucket.key)}</strong>
							</td>
							<td>{demandBucket.committedSalesOrderDemand || '—'}</td>
							<td>
								<input
									type="number"
									min="0"
									step="1"
									value={projectionEntry?.quantity ?? 0}
									onchange={(event) =>
										onProjectionQuantityChange(
											projectionEntry?.id ?? '',
											(event.currentTarget as HTMLInputElement).valueAsNumber
										)}
									aria-label="Projected demand for {demandBucket.bucket.key}"
								/>
							</td>
							<td>
								<span class:has-demand={demandBucket.totalDemand > 0}>
									{demandBucket.totalDemand || '—'}
								</span>
							</td>
							{#if hasFeasibleWindows}
								<td
									class:is-late={isFeasibleDateLate(feasibleDate, demandBucket.bucket.endDate)}
									title={feasibleDate ?? ''}
								>
									{formatFeasibleDate(feasibleDate)}
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

