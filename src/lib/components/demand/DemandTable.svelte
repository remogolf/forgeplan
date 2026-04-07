<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { DemandTableRowViewModel, HistoricalTableRowViewModel } from '$lib/viewmodels/demand/page';

	let {
		rows = [],
		historicalRows = [],
		onProjectionQuantityChange = () => undefined,
		onResetRow = () => undefined
	} = $props<{
		rows?: DemandTableRowViewModel[];
		historicalRows?: HistoricalTableRowViewModel[];
		onProjectionQuantityChange?: (entryId: string, quantity: number) => void;
		onResetRow?: (entryId: string) => void;
	}>();
</script>

<SectionCard
	title="Weekly Demand Table"
	description="Edit projected demand by week while keeping committed SO demand read-only and visible."
	eyebrow="Table"
>
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th scope="col">Week</th>
					<th scope="col">Committed</th>
					<th scope="col">Baseline Projected</th>
					<th scope="col">Scenario Projected</th>
					<th scope="col">Total</th>
					<th scope="col">Override</th>
					<th scope="col">Committed SOs</th>
					<th scope="col">Action</th>
				</tr>
			</thead>

			{#if historicalRows.length > 0}
				<tbody class="historical-section">
					<tr class="section-label-row">
						<td colspan="8" class="section-label">Historical (fulfilled SOs)</td>
					</tr>
					{#each historicalRows as row}
						<tr class="historical-row">
							<td>
								<strong>{row.bucketKey}</strong>
								<div>{row.startDate} → {row.endDate}</div>
							</td>
							<td class="muted">—</td>
							<td class="muted">—</td>
							<td class="muted">—</td>
							<td><strong>{row.actualQuantity}</strong></td>
							<td class="muted">—</td>
							<td class="muted">{row.orderCount} order{row.orderCount !== 1 ? 's' : ''}</td>
							<td class="muted">—</td>
						</tr>
					{/each}
				</tbody>

				<tbody>
					<tr class="section-label-row">
						<td colspan="8" class="section-label">Planning horizon (editable)</td>
					</tr>
				</tbody>
			{/if}

			<tbody>
				{#each rows as row}
					<tr class:overridden={row.isOverridden}>
						<td>
							<strong>{row.bucketKey}</strong>
							<div>{row.startDate} → {row.endDate}</div>
						</td>
						<td>{row.committedQuantity}</td>
						<td>{row.baselineProjectedQuantity}</td>
						<td>
							<input
								type="number"
								min="0"
								step="1"
								value={row.projectedQuantity}
								oninput={(event) =>
									onProjectionQuantityChange(
										row.entryId,
										(event.currentTarget as HTMLInputElement).valueAsNumber
									)}
							/>
						</td>
						<td><strong>{row.totalQuantity}</strong></td>
						<td>
							<span class:override-badge={true} class:override-badge--active={row.isOverridden}>
								{row.overrideLabel}
							</span>
						</td>
						<td>{row.committedReferenceLabels.join(', ') || 'None'}</td>
						<td>
							<button
								type="button"
								disabled={!row.isOverridden}
								onclick={() => onResetRow(row.entryId)}
							>
								Reset
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</SectionCard>

