<script lang="ts">
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import type { PlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';

	let {
		capacity,
		onDefaultCapacityChange = () => undefined,
		onBucketCapacityChange = () => undefined,
		onResetBucketCapacity = () => undefined
	} = $props<{
		capacity: PlanningControlsViewModel['capacity'];
		onDefaultCapacityChange?: (value: string) => void;
		onBucketCapacityChange?: (bucketKey: string, value: string) => void;
		onResetBucketCapacity?: (bucketKey: string) => void;
	}>();
</script>

<section class="control-section">
	<header>
		<h3>Capacity</h3>
		<p>Default daily capacity plus per-bucket overrides for BO scheduling.</p>
	</header>

	<div class="default-row">
		<label>
			<span>Default capacity</span>
			<input
				type="number"
				min="0"
				step="1"
				value={capacity.currentDefaultUnits ?? ''}
				onchange={(event) =>
					onDefaultCapacityChange((event.currentTarget as HTMLInputElement).value)}
			/>
		</label>
		<div class="default-meta">
			<p><strong>Baseline:</strong> {capacity.baselineDefaultUnits ?? 'Not set'}</p>
			<StatusBadge
				status={capacity.isDefaultOverridden ? 'warning' : 'on-time'}
				label={capacity.isDefaultOverridden ? 'Override' : 'Baseline'}
			/>
		</div>
	</div>

	{#if capacity.errorMessage}
		<p class="error-copy">{capacity.errorMessage}</p>
	{/if}

	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th>Day</th>
					<th>Date</th>
					<th>Baseline</th>
					<th>Override</th>
					<th>Effective</th>
					<th>State</th>
					<th></th>
				</tr>
			</thead>
			<tbody>
				{#each capacity.rows as row (row.bucketKey)}
					<tr>
						<td>{row.bucketKey}</td>
						<td>{row.startDate}</td>
						<td>{row.baselineUnits ?? 'Not set'}</td>
						<td>
							<input
								type="number"
								min="0"
								step="1"
								value={row.overrideUnits ?? ''}
								onchange={(event) =>
									onBucketCapacityChange(
										row.bucketKey,
										(event.currentTarget as HTMLInputElement).value
									)}
							/>
							{#if row.errorMessage}
								<div class="cell-error">{row.errorMessage}</div>
							{/if}
						</td>
						<td>{row.effectiveUnits ?? 'Not set'}</td>
						<td>
							<StatusBadge
								status={row.isOverridden ? 'warning' : 'on-time'}
								label={row.isOverridden ? 'Override' : 'Baseline'}
							/>
						</td>
						<td>
							<button type="button" onclick={() => onResetBucketCapacity(row.bucketKey)}>
								Reset
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

