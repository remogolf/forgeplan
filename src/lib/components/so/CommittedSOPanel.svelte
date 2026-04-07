<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { Part } from '$lib/domain/inventory/part';
	import type { CommittedSalesCommitmentRow } from '$lib/services/committed-data/build-committed-cockpit';

	let { part = null, commitments = [] } = $props<{
		part?: Part | null;
		commitments?: CommittedSalesCommitmentRow[];
	}>();
</script>

<SectionCard
	title="Customer Commitments"
	description="Line-level committed sales-order view for the focused finished good. No feasible-date correction is calculated in this slice."
	eyebrow="Sales Orders"
>
	{#if !part || commitments.length === 0}
		<EmptyState
			title="No customer commitments"
			message="No open sales-order commitments were found for the selected finished good."
		/>
	{:else}
		<p class="panel-copy">
			Focused part: <strong>{part.sku}</strong> {part.name}
		</p>

		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">SO</th>
						<th scope="col">Customer</th>
						<th scope="col">Status</th>
						<th scope="col">Due</th>
						<th scope="col">Qty</th>
						<th scope="col">Allocated</th>
						<th scope="col">Shipped</th>
						<th scope="col">Remaining</th>
					</tr>
				</thead>
				<tbody>
					{#each commitments as commitment}
						<tr>
							<td>{commitment.orderNumber}</td>
							<td>{commitment.customerName ?? 'n/a'}</td>
							<td>{commitment.status}</td>
							<td>{commitment.dueDate}</td>
							<td>{commitment.quantity}</td>
							<td>{commitment.allocatedQuantity}</td>
							<td>{commitment.shippedQuantity}</td>
							<td>{commitment.remainingQuantity}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

