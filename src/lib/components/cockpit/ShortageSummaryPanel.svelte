<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import ReasonBadge from '$lib/components/common/ReasonBadge.svelte';
	import type {
		CockpitSummaryCard,
		ComponentShortageRowViewModel,
		CockpitIssueRowViewModel
	} from '$lib/viewmodels/cockpit/presentation';

	let {
		collapsible = false,
		summaryCards = [],
		componentShortages = [],
		issues = [],
		selectedKey = null,
		highlightedKeys = [],
		onSelect = () => undefined
	} = $props<{
		collapsible?: boolean;
		summaryCards?: CockpitSummaryCard[];
		componentShortages?: ComponentShortageRowViewModel[];
		issues?: CockpitIssueRowViewModel[];
		selectedKey?: string | null;
		highlightedKeys?: string[];
		onSelect?: (key: string, anchor: Element) => void;
	}>();

	function isHighlighted(key: string): boolean {
		return highlightedKeys.includes(key);
	}
</script>

<SectionCard
	title="Shortage Summary"
	description="Component shortages and planning issues that block builds or delay sales orders."
	eyebrow="Risk"
	{collapsible}
>
	{#if summaryCards.length > 0}
		<div class="summary-cards">
			{#each summaryCards as card}
				<div class="summary-card summary-card--{card.tone}">
					<span class="summary-card__value">{card.value}</span>
					<span class="summary-card__label">{card.label}</span>
				</div>
			{/each}
		</div>
	{/if}

	{#if componentShortages.length === 0 && issues.length === 0}
		<EmptyState
			title="No shortages"
			message="All component demand is covered by committed supply within the planning horizon."
		/>
	{:else}
		{#if componentShortages.length > 0}
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th scope="col">Component</th>
							<th scope="col">Week</th>
							<th scope="col">Required</th>
							<th scope="col">Opening Stock</th>
							<th scope="col">Committed Supply</th>
							<th scope="col">Shortage</th>
							<th scope="col">Status</th>
							<th scope="col">Reasons</th>
						</tr>
					</thead>
					<tbody>
						{#each componentShortages as row}
							<tr
								class:selected={selectedKey === row.key}
								class:highlighted={isHighlighted(row.key)}
								tabindex="0"
								data-cockpit-selectable
								onclick={(e) => onSelect(row.key, e.currentTarget as Element)}
								onkeydown={(event) => {
									if (event.key === 'Enter' || event.key === ' ')
										onSelect(row.key, event.currentTarget as Element);
								}}
							>
								<td>{row.partLabel}</td>
								<td>{row.bucketKey}</td>
								<td>{row.grossDemand}</td>
								<td>{row.openingStock}</td>
								<td>{row.incomingCommittedSupply}</td>
								<td>{row.shortage}</td>
								<td><StatusBadge status={row.status} /></td>
								<td class="badges">
									{#each row.reasonCodes as reason}
										<ReasonBadge {reason} />
									{/each}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}

		{#if issues.length > 0}
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th scope="col">Issue</th>
							<th scope="col">Part</th>
							<th scope="col">Message</th>
							<th scope="col">Status</th>
						</tr>
					</thead>
					<tbody>
						{#each issues as issue}
							<tr
								class:selected={selectedKey === issue.key}
								class:highlighted={isHighlighted(issue.key)}
								tabindex="0"
								data-cockpit-selectable
								onclick={(e) => onSelect(issue.key, e.currentTarget as Element)}
								onkeydown={(event) => {
									if (event.key === 'Enter' || event.key === ' ')
										onSelect(issue.key, event.currentTarget as Element);
								}}
							>
								<td>{issue.label}</td>
								<td>{issue.partLabel ?? '—'}</td>
								<td>{issue.summary}</td>
								<td><StatusBadge status={issue.status} /></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	{/if}
</SectionCard>
