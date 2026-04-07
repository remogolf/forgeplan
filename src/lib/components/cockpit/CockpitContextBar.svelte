<script lang="ts">
	import SyncStatusBadge from '$lib/components/common/SyncStatusBadge.svelte';
	import type { CockpitSummaryCard } from '$lib/viewmodels/cockpit/presentation';
	import type { PlanningFocusOption } from '$lib/types/ui';

	let {
		options = [],
		selectedId = null,
		generatedAt = '',
		scenarioName = '',
		hasUnsavedChanges = false,
		syncLabel,
		syncTone,
		summaryCards = [],
		onRefresh = () => undefined,
		isRefreshing = false,
		refreshError = null
	} = $props<{
		options?: PlanningFocusOption[];
		selectedId?: string | null;
		generatedAt?: string;
		scenarioName: string;
		hasUnsavedChanges?: boolean;
		syncLabel: string;
		syncTone: 'neutral' | 'warning' | 'danger';
		summaryCards?: CockpitSummaryCard[];
		onRefresh?: () => void;
		isRefreshing?: boolean;
		refreshError?: string | null;
	}>();

	function submitSelection(event: Event): void {
		(event.currentTarget as HTMLSelectElement).form?.requestSubmit();
	}
</script>

<section class="context-bar">
	<div class="context-bar__identity">
		<p class="context-bar__eyebrow">Planning Dashboard MVP</p>
		<div class="context-bar__meta">
			<div>
				<h1>Planning Dashboard</h1>
				<p>
					{scenarioName}
					{#if hasUnsavedChanges}
						<span class="dirty-pill">Unsaved</span>
					{/if}
				</p>
			</div>
			<div class="context-bar__status">
				<SyncStatusBadge label={syncLabel} tone={syncTone} />
				<span>Baseline snapshot {generatedAt}</span>
			</div>
		</div>
	</div>

	<form method="GET" class="context-bar__picker">
		<label>
			<span>Finished good in focus</span>
			<select name="part" value={selectedId ?? ''} onchange={submitSelection}>
				{#each options as option}
					<option value={option.id} selected={option.id === selectedId}>
						{option.sku} · {option.name}
					</option>
				{/each}
			</select>
		</label>
		<button type="submit">Open</button>
		<button type="button" class="context-bar__refresh" disabled={isRefreshing} onclick={onRefresh}>
			{isRefreshing ? 'Refreshing…' : 'Refresh baseline'}
		</button>
	</form>

	<p class="context-bar__picker-meta">
		{options.length} finished good{options.length === 1 ? '' : 's'} in current baseline snapshot.
		{#if refreshError}
			<span class="context-bar__refresh-error">{refreshError}</span>
		{/if}
	</p>

	<div class="context-bar__metrics">
		{#each summaryCards as card}
			<div class={`metric metric--${card.tone}`}>
				<span>{card.label}</span>
				<strong>{card.value}</strong>
			</div>
		{/each}
	</div>
</section>

