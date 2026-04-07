<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type {
		CommittedCockpitSummary,
		CommittedTimelineEvent
	} from '$lib/services/committed-data/build-committed-cockpit';

	let { summary, events = [] } = $props<{
		summary: CommittedCockpitSummary;
		events?: CommittedTimelineEvent[];
	}>();
</script>

<SectionCard
	title="Committed Timeline"
	description="Date-ordered view of customer due dates, build completion targets, and component purchase receipts for the focused finished good."
	eyebrow="Cross-Entity View"
>
	<div class="metrics">
		<div>
			<span>Open SOs</span>
			<strong>{summary.openSalesOrderCount}</strong>
		</div>
		<div>
			<span>Open BOs</span>
			<strong>{summary.openBuildOrderCount}</strong>
		</div>
		<div>
			<span>Open POs</span>
			<strong>{summary.openPurchaseOrderCount}</strong>
		</div>
		<div>
			<span>Components</span>
			<strong>{summary.componentCount}</strong>
		</div>
		<div>
			<span>Supplier options</span>
			<strong>{summary.supplierOptionCount}</strong>
		</div>
		<div>
			<span>Audit issues</span>
			<strong>{summary.issueCount}</strong>
		</div>
	</div>

	{#if events.length === 0}
		<EmptyState
			title="No dated commitments"
			message="No dated SO, BO, or PO events were found for the selected focus part."
		/>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Date</th>
						<th scope="col">Type</th>
						<th scope="col">Reference</th>
						<th scope="col">Status</th>
						<th scope="col">Qty</th>
						<th scope="col">Note</th>
					</tr>
				</thead>
				<tbody>
					{#each events as event}
						<tr>
							<td>{event.date}</td>
							<td>{event.type}</td>
							<td>{event.label}</td>
							<td>{event.status}</td>
							<td>{event.quantity}</td>
							<td>{event.note ?? 'n/a'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

