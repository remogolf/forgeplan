<script lang="ts">
	import { untrack } from 'svelte';
	import type { PlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';

	let {
		policyFlags,
		onCapacitySmoothingHorizonWeeksChange = () => undefined
	} = $props<{
		policyFlags: PlanningControlsViewModel['policyFlags'];
		onCapacitySmoothingHorizonWeeksChange?: (value: string) => void;
	}>();

	// Local draft committed on blur/Enter, same pattern as HorizonControls.
	let smoothingDraft = $state(
		untrack(() => String(policyFlags.capacitySmoothingHorizonWeeks ?? ''))
	);

	$effect(() => {
		smoothingDraft = String(policyFlags.capacitySmoothingHorizonWeeks ?? '');
	});

	function commitSmoothing() {
		onCapacitySmoothingHorizonWeeksChange(smoothingDraft);
	}

	const isSmoothing = $derived(
		policyFlags.capacitySmoothingHorizonWeeks !== null &&
			policyFlags.capacitySmoothingHorizonWeeks > 0
	);
</script>

<div class="control-section">
	<div class="control-header">
		<div class="control-title">
			<h4>Build Scheduling Policy</h4>
			<p>
				Control how build orders are sized relative to available capacity. When capacity smoothing is
				enabled, the scheduler looks ahead and pulls future demand into the current BO rather than
				issuing one small BO per shortage week.
			</p>
		</div>
	</div>

	<div class="control-body">
		<div class="input-group">
			<label for="smoothing-horizon">
				Capacity smoothing horizon (weeks)
				{#if isSmoothing}
					<span class="active-badge">active</span>
				{/if}
			</label>
			<div
				class="input-shell"
				class:is-overridden={isSmoothing}
				class:has-error={!!policyFlags.errorMessage}
			>
				<input
					id="smoothing-horizon"
					type="number"
					min="0"
					max="52"
					value={smoothingDraft}
					oninput={(e) => {
						smoothingDraft = e.currentTarget.value;
					}}
					onblur={commitSmoothing}
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							e.currentTarget.blur();
						}
					}}
					placeholder="0 = disabled"
				/>
				{#if isSmoothing}
					<span class="override-indicator" title="Capacity smoothing active">●</span>
				{/if}
			</div>
			<p class="help-text">
				Leave blank or set to 0 to disable. Set to e.g. 4 to allow the scheduler to merge up to 4
				weeks of future demand into a single BO when capacity allows.
			</p>
			{#if policyFlags.errorMessage}
				<p class="error-text">{policyFlags.errorMessage}</p>
			{/if}
		</div>
	</div>
</div>

