<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import type { ComponentStockChartViewModel } from '$lib/viewmodels/cockpit/component-stock';

	let {
		collapsible = false,
		charts = []
	} = $props<{
		collapsible?: boolean;
		charts?: ComponentStockChartViewModel[];
	}>();
</script>

<SectionCard
	title="Component Stock"
	description="Week-by-week stock levels for each component: committed supply, planned inbound, and demand."
	eyebrow="Components"
	{collapsible}
>
	{#if charts.length === 0}
		<EmptyState
			title="No component data"
			message="Component stock charts will appear once component demand is planned."
		/>
	{:else}
		{#each charts as chart}
			<div class="component-stock-chart">
				<h3 class="component-stock-chart__title">{chart.partLabel}</h3>
				{#if chart.parentFGLabel}
					<p class="component-stock-chart__parent">For: {chart.parentFGLabel}</p>
				{/if}
				<div class="table-wrap">
					<table>
						<thead>
							<tr>
								<th scope="col">Week</th>
								<th scope="col">Opening Stock</th>
								<th scope="col">Committed Supply</th>
								<th scope="col">Planned Inbound</th>
								<th scope="col">Demand</th>
								<th scope="col">Closing Stock</th>
								<th scope="col">Status</th>
							</tr>
						</thead>
						<tbody>
							{#each chart.buckets as bucket}
								<tr
									class:is-past={bucket.isPast}
									class:is-current={bucket.isCurrent}
									class:is-short={bucket.shortage > 0}
								>
									<td>{bucket.bucketKey}</td>
									<td>{bucket.openingStock}</td>
									<td>{bucket.incomingCommittedSupply}</td>
									<td>{bucket.plannedInbound}</td>
									<td>{bucket.grossDemand}</td>
									<td>{bucket.fullClosingStock}</td>
									<td>{bucket.netAvailabilityStatus}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		{/each}
	{/if}
</SectionCard>
