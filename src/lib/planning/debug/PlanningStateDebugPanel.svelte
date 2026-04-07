<script lang="ts">
	import type {
		PlanningDebugViewModel,
		PlanningDebugStateId
	} from '$lib/planning/debug/viewmodel';

	let {
		model,
		open = false,
		activeStateId = null,
		onToggle = () => undefined,
		onSelectState = () => undefined
	} = $props<{
		model: PlanningDebugViewModel;
		open?: boolean;
		activeStateId?: PlanningDebugStateId | null;
		onToggle?: () => void;
		onSelectState?: (id: PlanningDebugStateId | null) => void;
	}>();

	const activeBlock = $derived(
		activeStateId ? model.blocks.find((b: import('$lib/planning/debug/viewmodel').PlanningDebugBlock) => b.id === activeStateId) ?? null : null
	);
</script>

{#if open}
	<div class="debug-panel" role="region" aria-label="Planning State Debug">
		<div class="debug-panel__header">
			<h2 class="debug-panel__title">Planning State Debug</h2>
			<button type="button" class="debug-panel__close" onclick={onToggle}>Close</button>
		</div>

		<div class="debug-panel__nav">
			{#each model.blocks as block}
				<button
					type="button"
					class="debug-panel__state-btn"
					class:active={activeStateId === block.id}
					onclick={() => onSelectState(block.id)}
				>
					{block.label}
				</button>
			{/each}
		</div>

		{#if activeBlock}
			<div class="debug-panel__content">
				<h3>{activeBlock.label}</h3>
				<pre class="debug-panel__json">{JSON.stringify(activeBlock.data, null, 2)}</pre>
			</div>
		{:else}
			<p class="debug-panel__hint">Select a planning stage above to inspect its state.</p>
		{/if}
	</div>
{:else}
	<button type="button" class="debug-panel__trigger" onclick={onToggle}>
		Debug ({model.blocks.length} states)
	</button>
{/if}
