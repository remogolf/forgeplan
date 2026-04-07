<script lang="ts">
	import { untrack } from 'svelte';
	import type { PlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';

	let {
		horizon,
		onHorizonWeeksChange = () => undefined,
		onLookbackWeeksChange = () => undefined,
		onResetHorizon = () => undefined
	} = $props<{
		horizon: PlanningControlsViewModel['horizon'];
		onHorizonWeeksChange?: (value: string) => void;
		onLookbackWeeksChange?: (value: string) => void;
		onResetHorizon?: () => void;
	}>();

	// Local draft so the user can type freely without triggering the pipeline on
	// every keystroke. We commit on blur or Enter. The draft resets to the canonical
	// value whenever horizon.weekCount changes (e.g. after a reset or load).
	// untrack() reads the initial prop value without creating a reactive dependency
	// (the $effect below handles all subsequent syncs).
	let draft = $state(untrack(() => String(horizon.weekCount ?? '')));
	let lookbackDraft = $state(untrack(() => String(horizon.lookbackWeeks ?? '')));

	$effect(() => {
		draft = String(horizon.weekCount ?? '');
		lookbackDraft = String(horizon.lookbackWeeks ?? '');
	});

	function commit() {
		onHorizonWeeksChange(draft);
	}

	function commitLookback() {
		onLookbackWeeksChange(lookbackDraft);
	}
</script>

<div class="control-section">
	<div class="control-header">
		<div class="control-title">
			<h4>Planning Horizon</h4>
			<p>Adjust the number of weeks projected in this scenario, and how far back to see historical context.</p>
		</div>
		<div class="control-actions">
			{#if horizon.isOverridden}
				<button type="button" class="text-button" onclick={onResetHorizon}>Reset to baseline</button>
			{/if}
		</div>
	</div>

	<div class="control-body">
		<div class="horizon-inputs">
			<div class="input-group">
				<label for="horizon-lookback">Lookback period (weeks)</label>
				<div class="input-shell" class:is-overridden={horizon.isOverridden} class:has-error={!!horizon.lookbackErrorMessage}>
					<input
						id="horizon-lookback"
						type="number"
						min="0"
						max="52"
						value={lookbackDraft}
						oninput={(e) => { lookbackDraft = e.currentTarget.value; }}
						onblur={commitLookback}
						onkeydown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); } }}
						placeholder="e.g. 4"
					/>
					{#if horizon.isOverridden}
						<span class="override-indicator" title="Scenario override active">●</span>
					{/if}
				</div>
				{#if horizon.lookbackErrorMessage}
					<p class="error-text">{horizon.lookbackErrorMessage}</p>
				{/if}
			</div>

			<div class="input-group">
				<label for="horizon-weeks">Forward horizon (weeks)</label>
				<div class="input-shell" class:is-overridden={horizon.isOverridden} class:has-error={!!horizon.errorMessage}>
					<input
						id="horizon-weeks"
						type="number"
						min="1"
						max="104"
						value={draft}
						oninput={(e) => { draft = e.currentTarget.value; }}
						onblur={commit}
						onkeydown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); } }}
						placeholder="e.g. 52"
					/>
					{#if horizon.isOverridden}
						<span class="override-indicator" title="Scenario override active">●</span>
					{/if}
				</div>
				{#if horizon.errorMessage}
					<p class="error-text">{horizon.errorMessage}</p>
				{/if}
			</div>
		</div>
	</div>
</div>

