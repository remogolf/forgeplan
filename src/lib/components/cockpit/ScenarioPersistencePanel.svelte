<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import type { ScenarioPersistenceViewModel } from '$lib/viewmodels/cockpit/planning-controls';
	import type { SavedScenarioSummary } from '$lib/services/scenarios/persistence';

	let {
		model,
		onSave = () => undefined,
		onLoad = () => undefined,
		onDuplicate = () => undefined,
		onReset = () => undefined
	} = $props<{
		model: ScenarioPersistenceViewModel;
		onSave?: () => void;
		onLoad?: (scenarioId: string) => void;
		onDuplicate?: () => void;
		onReset?: () => void;
	}>();

	let selectedScenarioId = $state('');

	$effect(() => {
		if (model.savedScenarios.some((scenario: SavedScenarioSummary) => scenario.id === selectedScenarioId)) {
			return;
		}

		selectedScenarioId =
			model.savedScenarios.find(
				(scenario: SavedScenarioSummary) => scenario.id === model.currentScenarioId
			)?.id ??
			model.savedScenarios[0]?.id ??
			'';
	});
</script>

<section class="control-section">
	<header>
		<h3>Scenario Persistence</h3>
		<p>Save the current assumptions, reload an earlier scenario, duplicate the current draft, or reset back to the current committed baseline.</p>
	</header>

	<div class="action-row">
		<button type="button" class="primary" disabled={!model.canSave} onclick={onSave}>Save scenario</button>
		<button type="button" onclick={onDuplicate}>Duplicate</button>
		<button type="button" onclick={onReset}>Reset to baseline</button>
		<StatusBadge
			status={model.hasUnsavedChanges ? 'warning' : 'on-time'}
			label={model.hasUnsavedChanges ? 'Unsaved changes' : 'Current scenario saved'}
		/>
	</div>

	{#if model.savedScenarios.length === 0}
		<EmptyState
			title="No saved scenarios"
			message="Save the current assumptions to create a reusable scenario for this finished good."
		/>
	{:else}
		<div class="load-row">
			<label>
				<span>Saved scenarios</span>
				<select bind:value={selectedScenarioId}>
					{#each model.savedScenarios as scenario}
						<option value={scenario.id}>
							{scenario.name} · {scenario.savedAt}
						</option>
					{/each}
				</select>
			</label>
			<button
				type="button"
				disabled={selectedScenarioId === ''}
				onclick={() => selectedScenarioId && onLoad(selectedScenarioId)}
			>
				Load scenario
			</button>
		</div>
	{/if}
</section>

