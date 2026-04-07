<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { Part } from '$lib/domain/inventory/part';
	import type { SalesOrder } from '$lib/domain/orders/sales-order';
	import type { SOImpactSummary } from '$lib/domain/planning/so-impact';

	let { impact = null, salesOrders = [], part = null, parts = [] } = $props<{
		impact?: SOImpactSummary | null;
		salesOrders?: SalesOrder[];
		part?: Part | null;
		parts?: Part[];
	}>();

	function findOrderNumber(salesOrderId: string): string {
		return (
			salesOrders.find((salesOrder: SalesOrder) => salesOrder.id === salesOrderId)?.orderNumber ??
			salesOrderId
		);
	}

	function findPartLabel(partId: string): string {
		const matchedPart = parts.find((candidate: Part) => candidate.id === partId);

		return matchedPart ? matchedPart.sku : partId;
	}
</script>

<SectionCard
	title="SO Impact"
	description="Committed sales orders now reflect the corrected BO completion dates, including delays caused by component shortages and late material."
	eyebrow="Customer Outcome"
>
	{#if !impact || !part}
		<EmptyState
			title="No SO impact"
			message="Committed sales-order impact will appear here once the demand-to-build slice has data to evaluate."
		/>
	{:else}
		<p class="panel-copy">
			Focused part: <strong>{part.sku}</strong> {part.name}
		</p>

		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Sales Order</th>
						<th scope="col">Original Due</th>
						<th scope="col">Feasible Due</th>
						<th scope="col">On Time</th>
						<th scope="col">Reasons</th>
						<th scope="col">Blocking Parts</th>
						<th scope="col">PO Links</th>
						<th scope="col">Build Links</th>
					</tr>
				</thead>
				<tbody>
					{#each impact.items as item}
						<tr class:late={!item.onTime}>
							<td>{findOrderNumber(item.salesOrderId)}</td>
							<td>{item.originalDueDate}</td>
							<td>{item.feasibleDueDate ?? 'unfulfilled'}</td>
							<td>{item.onTime ? 'Yes' : 'No'}</td>
							<td>{item.delayReasons.join(', ') || 'On time'}</td>
							<td>{item.blockingComponentPartIds.map(findPartLabel).join(', ') || 'n/a'}</td>
							<td>{item.impactedByPurchaseRecommendationIds.join(', ') || 'n/a'}</td>
							<td>{item.impactedByBuildOrderIds.join(', ') || 'n/a'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

