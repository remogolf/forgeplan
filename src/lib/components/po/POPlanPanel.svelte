<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { Part } from '$lib/domain/inventory/part';
	import type { ComponentPlan, ComponentPlanLine } from '$lib/domain/planning/component-plan';
	import type { POPlan } from '$lib/domain/planning/po-plan';

	let { componentPlans = [], purchasePlans = [], parts = [], collapsible = false } = $props<{
		componentPlans?: ComponentPlan[];
		purchasePlans?: POPlan[];
		parts?: Part[];
		collapsible?: boolean;
	}>();

	function findPartLabel(partId: string): string {
		const matchedPart = parts.find((candidate: Part) => candidate.id === partId);

		return matchedPart ? `${matchedPart.sku} ${matchedPart.name}` : partId;
	}
</script>

<SectionCard
	title="Material Loop"
	description="Component shortages are netted against stock and committed inbound POs, then translated into explicit PO recommendations with lead-time visibility."
	eyebrow="Supplier Planning"
	{collapsible}
>
	{#if componentPlans.length === 0}
		<EmptyState
			title="No component demand"
			message="Component netting will appear here once BO recommendations create BOM-driven component demand."
		/>
	{:else}
		<div class="stack">
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th scope="col">Component</th>
							<th scope="col">Bucket</th>
							<th scope="col">Opening</th>
							<th scope="col">Inbound PO</th>
							<th scope="col">Gross Demand</th>
							<th scope="col">Shortage</th>
							<th scope="col">Closing</th>
							<th scope="col">Status</th>
						</tr>
					</thead>
					<tbody>
						{#each componentPlans as componentPlan}
							{#each componentPlan.lines.filter((line: ComponentPlanLine) => line.grossDemand > 0 || line.shortage > 0) as line}
								<tr class:attention={line.shortage > 0 || line.netAvailabilityStatus !== 'covered-on-time'}>
									<td>{findPartLabel(componentPlan.componentPartId)}</td>
									<td>{line.bucketKey}</td>
									<td>{line.openingStock}</td>
									<td>{line.incomingCommittedSupply}</td>
									<td>{line.grossDemand}</td>
									<td>{line.shortage}</td>
									<td>{line.closingStock}</td>
									<td>{line.netAvailabilityStatus}</td>
								</tr>
							{/each}
						{/each}
					</tbody>
				</table>
			</div>

			{#if purchasePlans.some((purchasePlan: POPlan) => purchasePlan.recommendations.length > 0)}
				<div class="table-wrap">
					<table>
						<thead>
							<tr>
								<th scope="col">Component</th>
								<th scope="col">Supplier</th>
								<th scope="col">Qty</th>
								<th scope="col">Required Receipt</th>
								<th scope="col">Projected Receipt</th>
								<th scope="col">Release</th>
								<th scope="col">Lead Time</th>
								<th scope="col">Feasibility</th>
								<th scope="col">Reasons</th>
							</tr>
						</thead>
						<tbody>
							{#each purchasePlans as purchasePlan}
								{#each purchasePlan.recommendations as recommendation}
									<tr class:attention={recommendation.feasibilityStatus !== 'feasible'}>
										<td>{findPartLabel(recommendation.partId)}</td>
										<td>{recommendation.supplierName ?? recommendation.supplierPartId ?? 'n/a'}</td>
										<td>{recommendation.quantity}</td>
										<td>{recommendation.requiredReceiptDate}</td>
										<td>{recommendation.projectedReceiptDate ?? 'unknown'}</td>
										<td>{recommendation.orderReleaseDate ?? 'unknown'}</td>
										<td>{recommendation.supplierLeadTimeDays ?? 'n/a'}</td>
										<td>{recommendation.feasibilityStatus}</td>
										<td>{recommendation.delayReasons.join(', ') || 'On time'}</td>
									</tr>
								{/each}
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<EmptyState
					title="No PO recommendations"
					message="Current component availability covers the exploded BOM demand inside the visible horizon."
				/>
			{/if}
		</div>
	{/if}
</SectionCard>

