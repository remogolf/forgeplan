<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import type { buildFGTransitionViewModel } from '$lib/viewmodels/cockpit/fg-transition';

	let {
		collapsible = false,
		model = null
	} = $props<{
		collapsible?: boolean;
		model?: ReturnType<typeof buildFGTransitionViewModel>;
	}>();
</script>

<SectionCard
	title="Finished Good Plan"
	description="Stock transitions day by day: opening stock, incoming supply, demand, and required new builds."
	eyebrow="FG Coverage"
	{collapsible}
>
	{#if !model || model.rows.length === 0}
		<EmptyState
			title="No FG plan data"
			message="Finished good stock plan will appear once demand and stock data are loaded."
		/>
	{:else}
		<div class="fg-metrics">
			{#each model.metrics as metric}
				<div class="fg-metric">
					<span class="fg-metric__label">{metric.label}</span>
					<span class="fg-metric__value">{metric.value}</span>
				</div>
			{/each}
		</div>

		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Day</th>
						<th scope="col">Opening Stock</th>
						<th scope="col">Incoming Supply</th>
						<th scope="col">Demand</th>
						<th scope="col">Available</th>
						<th scope="col">Shortage</th>
						<th scope="col">Required Build</th>
						<th scope="col">Status</th>
					</tr>
				</thead>
				<tbody>
					{#each model.rows as row}
						<tr class:is-short={row.coverageStatus === 'short'}>
							<td>{row.bucketKey}</td>
							<td>{row.openingStock}</td>
							<td>{row.incomingSupply}</td>
							<td>{row.demand}</td>
							<td>{row.availableBeforeDemand}</td>
							<td>{row.shortage}</td>
							<td>{row.requiredBuildQuantity}</td>
							<td>{row.coverageStatus}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>
