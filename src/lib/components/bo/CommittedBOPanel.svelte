<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { Part } from '$lib/domain/inventory/part';
	import type { CommittedBuildRow } from '$lib/services/committed-data/build-committed-cockpit';

	let { part = null, buildOrders = [] } = $props<{
		part?: Part | null;
		buildOrders?: CommittedBuildRow[];
	}>();
</script>

<SectionCard
	title="Committed Build Orders"
	description="Open build orders already committed for the focused finished good. This is execution baseline, not a recommendation layer."
	eyebrow="Manufacturing"
>
	{#if !part || buildOrders.length === 0}
		<EmptyState
			title="No committed BOs"
			message="No open build orders were found for the selected finished good."
		/>
	{:else}
		<p class="panel-copy">
			Focused part: <strong>{part.sku}</strong> {part.name}
		</p>

		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">BO</th>
						<th scope="col">Status</th>
						<th scope="col">Qty</th>
						<th scope="col">Completed</th>
						<th scope="col">Remaining</th>
						<th scope="col">Start</th>
						<th scope="col">Target</th>
						<th scope="col">External</th>
					</tr>
				</thead>
				<tbody>
					{#each buildOrders as buildOrder}
						<tr>
							<td>{buildOrder.orderNumber}</td>
							<td>{buildOrder.status}</td>
							<td>{buildOrder.quantity}</td>
							<td>{buildOrder.completedQuantity}</td>
							<td>{buildOrder.remainingQuantity}</td>
							<td>{buildOrder.plannedStartDate ?? 'n/a'}</td>
							<td>{buildOrder.plannedFinishDate ?? 'n/a'}</td>
							<td>{buildOrder.isExternal ? 'Yes' : 'No'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

