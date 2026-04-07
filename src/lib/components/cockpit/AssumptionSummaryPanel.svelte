<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import type { buildAssumptionSummaryViewModel } from '$lib/viewmodels/cockpit/assumptions';

	let {
		collapsible = false,
		model = null
	} = $props<{
		collapsible?: boolean;
		model?: ReturnType<typeof buildAssumptionSummaryViewModel> | null;
	}>();
</script>

<SectionCard
	title="Scenario Assumptions"
	description="Active overrides compared to baseline: capacity, lead times, and quantity rules."
	eyebrow="Assumptions"
	{collapsible}
>
	{#if !model || model.assumptions.length === 0}
		<EmptyState
			title="No assumptions"
			message="Scenario assumptions and overrides will appear here when you adjust the planning parameters."
		/>
	{:else}
		{#if !model.hasOverrides}
			<p class="panel-copy">All parameters are at baseline values.</p>
		{/if}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Parameter</th>
						<th scope="col">Baseline</th>
						<th scope="col">Current</th>
						<th scope="col">Override</th>
					</tr>
				</thead>
				<tbody>
					{#each model.assumptions as assumption}
						<tr class:is-override={assumption.isOverride}>
							<td>{assumption.label}</td>
							<td>{assumption.baselineValue ?? '—'}</td>
							<td>{assumption.currentValue ?? '—'}</td>
							<td>{assumption.isOverride ? 'Yes' : 'No'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>
