<script lang="ts">
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import type { ScenarioHeaderViewModel } from '$lib/viewmodels/cockpit/planning-controls';

	let {
		model,
		onMetadataChange = () => undefined
	} = $props<{
		model: ScenarioHeaderViewModel;
		onMetadataChange?: (updates: { name?: string; description?: string; notes?: string | null }) => void;
	}>();
</script>

<div class="header-stack">
	<div class="header-meta">
		<div class="header-status">
			<StatusBadge status={model.hasUnsavedChanges ? 'warning' : 'on-time'} label={model.hasUnsavedChanges ? 'Unsaved changes' : 'Saved'} />
			<span>{model.savedScenarioCount} saved scenario{model.savedScenarioCount === 1 ? '' : 's'}</span>
		</div>
		<div class="header-copy">
			<p><strong>Scenario ID:</strong> {model.id ?? 'Draft'}</p>
			<p><strong>Baseline snapshot:</strong> {model.baselineGeneratedAt ?? 'unknown'}</p>
			<p><strong>Last saved:</strong> {model.lastSavedAt ?? 'Not saved yet'}</p>
		</div>
	</div>

	<div class="field-grid">
		<label>
			<span>Name</span>
			<input
				type="text"
				value={model.name}
				oninput={(event) =>
					onMetadataChange({ name: (event.currentTarget as HTMLInputElement).value })}
			/>
		</label>
		<label>
			<span>Description</span>
			<input
				type="text"
				value={model.description}
				oninput={(event) =>
					onMetadataChange({ description: (event.currentTarget as HTMLInputElement).value })}
			/>
		</label>
		<label class="field-grid__full">
			<span>Notes</span>
			<textarea
				rows="3"
				oninput={(event) =>
					onMetadataChange({ notes: (event.currentTarget as HTMLTextAreaElement).value })}
			>{model.notes}</textarea>
		</label>
	</div>

	{#if model.baselineMismatchMessage}
		<p class="warning-copy">{model.baselineMismatchMessage}</p>
	{/if}
</div>

