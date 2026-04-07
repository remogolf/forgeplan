<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { Part } from '$lib/domain/inventory/part';
	import type { CommittedDemandBucketView } from '$lib/services/committed-data/build-committed-cockpit';

	let { part = null, buckets = [] } = $props<{
		part?: Part | null;
		buckets?: CommittedDemandBucketView[];
	}>();
</script>

<SectionCard
	title="Committed Demand"
	description="Open customer commitments for the focused finished good, grouped by due date. This is the committed baseline only."
	eyebrow="Sales Orders"
>
	{#if !part || buckets.length === 0}
		<EmptyState
			title="No committed demand"
			message="No open sales-order lines were found for the selected finished good."
		/>
	{:else}
		<p class="panel-copy">
			Focused part: <strong>{part.sku}</strong> {part.name}
		</p>

		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Due Date</th>
						<th scope="col">Orders</th>
						<th scope="col">Lines</th>
						<th scope="col">Qty</th>
						<th scope="col">Allocated</th>
						<th scope="col">Shipped</th>
						<th scope="col">Remaining</th>
						<th scope="col">References</th>
					</tr>
				</thead>
				<tbody>
					{#each buckets as bucket}
						<tr>
							<td>{bucket.dueDate}</td>
							<td>{bucket.orderCount}</td>
							<td>{bucket.lineCount}</td>
							<td>{bucket.totalQuantity}</td>
							<td>{bucket.allocatedQuantity}</td>
							<td>{bucket.shippedQuantity}</td>
							<td>{bucket.remainingQuantity}</td>
							<td>{bucket.orderNumbers.join(', ')}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

