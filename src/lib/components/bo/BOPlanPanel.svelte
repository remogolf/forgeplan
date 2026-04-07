<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { Part } from '$lib/domain/inventory/part';
	import type { BOPlan } from '$lib/domain/planning/bo-plan';

	let { buildPlans = [], parts = [] } = $props<{
		buildPlans?: BOPlan[];
		parts?: Part[];
	}>();

	function findPartLabel(partId: string): string {
		const matchedPart = parts.find((candidate: Part) => candidate.id === partId);

		return matchedPart ? `${matchedPart.sku} ${matchedPart.name}` : partId;
	}
</script>

<SectionCard
	title="Build Loop"
	description="FG shortages are translated into required new BO output, constrained by available weekly capacity and material readiness."
	eyebrow="Production Planning"
>
	{#if buildPlans.length === 0}
		<EmptyState
			title="No builds required"
			message="The current slice shows no finished-good shortages requiring new build recommendations."
		/>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th scope="col">Finished Good</th>
						<th scope="col">Bucket</th>
						<th scope="col">Qty</th>
						<th scope="col">Capacity Start</th>
						<th scope="col">Material Ready</th>
						<th scope="col">Feasibility</th>
						<th scope="col">Status</th>
						<th scope="col">Reasons</th>
					</tr>
				</thead>
				<tbody>
					{#each buildPlans as buildPlan}
						{#each buildPlan.recommendations as recommendation}
							<tr class:attention={recommendation.feasibilityStatus !== 'feasible'}>
								<td>{findPartLabel(buildPlan.partId)}</td>
								<td>{recommendation.sourceDemandBucketKey}</td>
								<td>{recommendation.requestedQuantity}</td>
								<td>{recommendation.capacityPlannedStartDate}</td>
								<td>{recommendation.earliestMaterialReadyDate}</td>
								<td>{recommendation.feasibilityStatus}</td>
								<td>{recommendation.capacityStatus}</td>
								<td>{recommendation.delayReasons.join(', ') || 'On time'}</td>
							</tr>
						{/each}
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</SectionCard>

