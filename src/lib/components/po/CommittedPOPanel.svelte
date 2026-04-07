<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type {
		CommittedPurchaseCoverageRow
	} from '$lib/services/committed-data/build-committed-cockpit';

	let { rows = [] } = $props<{
		rows?: CommittedPurchaseCoverageRow[];
	}>();
</script>

<SectionCard
	title="Component Purchase Coverage"
	description="Current stock, open purchase quantity, supplier options, and lead-time visibility for BOM components of the focused finished good."
	eyebrow="Supplier Inputs"
>
	{#if rows.length === 0}
		<EmptyState
			title="No component purchasing view"
			message="No BOM-backed component purchase coverage was found for the selected finished good."
		/>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Component</th>
						<th scope="col">Qty / FG</th>
						<th scope="col">On Hand</th>
						<th scope="col">Available</th>
						<th scope="col">Open PO Qty</th>
						<th scope="col">Open POs</th>
						<th scope="col">Supplier Options</th>
						<th scope="col">Best Lead Time</th>
						<th scope="col">Lead-Time Notes</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as row}
						<tr class:attention={row.hasLeadTimeGap || row.hasAmbiguousLeadTime}>
							<td>{row.componentSku} {row.componentName}</td>
							<td>{row.quantityPer}</td>
							<td>{row.stockOnHand}</td>
							<td>{row.stockAvailable}</td>
							<td>{row.openPurchaseQuantity}</td>
							<td>{row.openPurchaseOrderNumbers.join(', ') || 'n/a'}</td>
							<td>{row.supplierOptionCount}</td>
							<td>{row.bestLeadTimeDays ?? 'n/a'}</td>
							<td>{row.leadTimeSourceLabels.join(', ') || 'n/a'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

