<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import ReasonBadge from '$lib/components/common/ReasonBadge.svelte';
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import type { BORecommendationRowViewModel } from '$lib/viewmodels/cockpit/presentation';

	let {
		rows = [],
		selectedKey = null,
		highlightedKeys = [],
		onSelect = () => undefined,
		onVisibleCount = () => undefined
	} = $props<{
		rows?: BORecommendationRowViewModel[];
		selectedKey?: string | null;
		highlightedKeys?: string[];
		onSelect?: (key: string, anchor: Element) => void;
		onVisibleCount?: (visible: number, total: number) => void;
	}>();

	let showAll = $state(true);

	const visibleRows = $derived(
		showAll ? rows : rows.filter((row: BORecommendationRowViewModel) => row.status !== 'on-time' || row.reasonCodes.length > 0)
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
		title="No build recommendations"
		message="Current FG stock and committed supply cover the visible demand horizon."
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
		<p class="table-empty-filter">All build recommendations are on time. <button type="button" onclick={() => (showAll = true)}>Show all</button></p>
	{:else}
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th scope="col">BO</th>
					<th scope="col">Coverage</th>
					<th scope="col">Bucket</th>
					<th scope="col">Qty</th>
					<th scope="col">Capacity</th>
					<th scope="col">Material Ready</th>
					<th scope="col">Planned</th>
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
						<td>{row.bucketKey}</td>
						<td>{row.quantity}</td>
						<td>{row.capacityStart ?? 'n/a'} -> {row.capacityFinish ?? 'n/a'}</td>
						<td>{row.materialReadyDate ?? 'blocked'}</td>
						<td>{row.plannedStart ?? 'n/a'} -> {row.plannedFinish ?? 'n/a'}</td>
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

>
