<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import type { PlanningIssue } from '$lib/domain/planning/planning-issue';

	let {
		collapsible = false,
		issues = []
	} = $props<{
		collapsible?: boolean;
		issues?: PlanningIssue[];
	}>();
</script>

<SectionCard
	title="Data Quality Warnings"
	description="Missing or incomplete data that limits planning accuracy. Resolve these in InvenTree to improve the plan."
	eyebrow="Data Quality"
	{collapsible}
>
	{#if issues.length === 0}
		<EmptyState
			title="No data quality issues"
			message="All required planning data is present and complete."
		/>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Severity</th>
						<th scope="col">Code</th>
						<th scope="col">Message</th>
					</tr>
				</thead>
				<tbody>
					{#each issues as issue}
						<tr class="severity-{issue.severity}">
							<td>{issue.severity}</td>
							<td>{issue.code}</td>
							<td>{issue.message}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>
