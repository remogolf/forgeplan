<script lang="ts">
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import type { PlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';

	let {
		leadTimes,
		onLeadTimeChange = () => undefined,
		onResetLeadTime = () => undefined
	} = $props<{
		leadTimes: PlanningControlsViewModel['leadTimes'];
		onLeadTimeChange?: (
			row: PlanningControlsViewModel['leadTimes']['rows'][number],
			value: string
		) => void;
		onResetLeadTime?: (row: PlanningControlsViewModel['leadTimes']['rows'][number]) => void;
	}>();
</script>

<section class="control-section">
	<header>
		<h3>Lead Times</h3>
		<p>Inspect baseline lead times and override them for the current scenario.</p>
	</header>

	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th>Subject</th>
					<th>Context</th>
					<th>Baseline</th>
					<th>Override</th>
					<th>Effective</th>
					<th>State</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each leadTimes.rows as row (row.subjectId)}
					<tr>
						<td>
							<strong>{row.label}</strong>
							<div>{row.subjectType === 'finished-good' ? 'Build lead time' : 'Supplier lead time'}</div>
						</td>
						<td>{row.partLabel ?? 'n/a'}{#if row.supplierLabel}<div>{row.supplierLabel}</div>{/if}</td>
						<td>{row.baselineDays ?? 'Missing'}</td>
						<td>
							<input
								type="number"
								min="0"
								step="1"
								value={row.overrideDays ?? ''}
								onchange={(event) => onLeadTimeChange(row, (event.currentTarget as HTMLInputElement).value)}
							/>
							{#if row.errorMessage}
								<div class="cell-error">{row.errorMessage}</div>
							{/if}
						</td>
						<td>{row.effectiveDays ?? 'Missing'}</td>
						<td>
							<StatusBadge
								status={row.isBaselineMissing ? 'blocked' : row.isOverridden ? 'warning' : 'on-time'}
								label={row.isBaselineMissing ? 'Missing baseline' : row.isOverridden ? 'Override' : 'Baseline'}
							/>
						</td>
						<td>
							<button type="button" onclick={() => onResetLeadTime(row)}>
								Reset
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

