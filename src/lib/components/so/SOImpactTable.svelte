<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import ReasonBadge from '$lib/components/common/ReasonBadge.svelte';
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import type { SOImpactRowViewModel } from '$lib/viewmodels/cockpit/presentation';

	let {
		rows = [],
		selectedKey = null,
		highlightedKeys = [],
		onSelect = () => undefined,
		onVisibleCount = () => undefined
	} = $props<{
		rows?: SOImpactRowViewModel[];
		selectedKey?: string | null;
		highlightedKeys?: string[];
		onSelect?: (key: string, anchor: Element) => void;
		onVisibleCount?: (visible: number, total: number) => void;
	}>();

	let showAll = $state(true);

	const visibleRows = $derived(
		showAll ? rows : rows.filter((row: SOImpactRowViewModel) => row.status !== 'on-time' || row.reasonCodes.length > 0)
	);

	$effect(() => {
		onVisibleCount(visibleRows.length, rows.length);
	});

	function isHighlighted(key: string): boolean {
		return highlightedKeys.includes(key);
	}
</script>

{#if rows.length === 0}
	<EmptyState
		title="No sales order impact"
		message="Customer delivery outcomes will appear once the current planning slice has committed sales demand."
	/>
{:else}
	<div class="table-toolbar">
		<span class="table-count">{visibleRows.length} / {rows.length} orders</span>
		<button
			type="button"
			class="table-filter-toggle"
			class:active={!showAll}
			onclick={() => (showAll = !showAll)}
		>
			{showAll ? 'Issues only' : 'Show all'}
		</button>
	</div>
	{#if visibleRows.length === 0}
		<p class="table-empty-filter">All sales orders are on time. <button type="button" onclick={() => (showAll = true)}>Show all</button></p>
	{:else}
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th scope="col">Sales Order</th>
					<th scope="col">Original Due</th>
					<th scope="col">Feasible Due</th>
					<th scope="col">Status</th>
					<th scope="col">Reasons</th>
				</tr>
			</thead>
			<tbody>
				{#each visibleRows as row}
					<tr
						class="layer-scenario"
						class:selected={selectedKey === row.key}
						class:highlighted={isHighlighted(row.key)}
						tabindex="0"
					data-cockpit-selectable
					onclick={(e) => onSelect(row.key, e.currentTarget as Element)}
					onkeydown={(event) => { if (event.key === 'Enter' || event.key === ' ') onSelect(row.key, event.currentTarget as Element); }}
					>
						<td><strong>{row.orderLabel}</strong></td>
						<td>{row.originalDueDate}</td>
						<td>{row.feasibleDueDate ?? 'unfulfilled'}</td>
						<td><StatusBadge status={row.status} /></td>
						<td class="badges">
							{#if row.reasonCodes.length === 0}
								<span>On time</span>
							{:else}
								{#each row.reasonCodes as reason}
									<ReasonBadge {reason} />
								{/each}
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	{/if}
{/if}

