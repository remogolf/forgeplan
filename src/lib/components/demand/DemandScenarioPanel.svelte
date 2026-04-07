<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import SyncStatusBadge from '$lib/components/common/SyncStatusBadge.svelte';
	import type { DemandScenarioPanelViewModel } from '$lib/viewmodels/demand/page';

	let {
		panel,
		syncTone = 'neutral',
		trendlineLookbackWeeks = 26,
		trendlineEnabled = false,
		hasTrendline = false,
		onLookbackChange = () => undefined,
		onTrendlineToggle = () => undefined,
		onApplyTrendline = () => undefined
	} = $props<{
		panel: DemandScenarioPanelViewModel;
		syncTone?: 'neutral' | 'warning' | 'danger';
		trendlineLookbackWeeks?: 12 | 26 | 52;
		trendlineEnabled?: boolean;
		hasTrendline?: boolean;
		onLookbackChange?: (weeks: 12 | 26 | 52) => void;
		onTrendlineToggle?: (enabled: boolean) => void;
		onApplyTrendline?: () => void;
	}>();
</script>

<SectionCard
	title="Scenario And Sources"
	description="This page keeps committed InvenTree demand, scenario demand inputs, and total planning demand visibly separate."
	eyebrow="Context"
>
	<div class="meta-grid">
		<div>
			<strong>Scenario</strong>
			<p>{panel.scenarioName}</p>
		</div>
		<div>
			<strong>Finished good</strong>
			<p>{panel.partLabel}</p>
		</div>
		<div>
			<strong>Horizon</strong>
			<p>{panel.horizonLabel}</p>
		</div>
		<div>
			<strong>Manual overrides</strong>
			<p>{panel.overrideCount}</p>
		</div>
	</div>

	<div class="status-stack">
		<div>
			<strong>Committed baseline</strong>
			<div class="status-line">
				<SyncStatusBadge label={panel.syncLabel} tone={syncTone} />
				<span>{panel.lastCommittedSyncAt ?? 'Unknown sync time'}</span>
			</div>
		</div>
		<div>
			<strong>Scenario state</strong>
			<p>{panel.hasUnsavedChanges ? 'Unsaved changes in current scenario draft.' : 'Current scenario matches the latest saved state or baseline.'}</p>
			<p>Last saved: {panel.lastSavedAt ?? 'Not saved in this session'}</p>
			<p>Baseline snapshot: {panel.baselineGeneratedAt ?? 'Unknown baseline'}</p>
		</div>
	</div>

	<div class="trendline-section">
		<strong class="section-heading">Historical Demand &amp; Trendline</strong>
		<div class="trendline-controls">
			<label class="control-row">
				<span>Lookback period</span>
				<select
					value={trendlineLookbackWeeks}
					onchange={(e) => {
						const val = parseInt((e.currentTarget as HTMLSelectElement).value, 10);
						if (val === 12 || val === 26 || val === 52) {
							onLookbackChange(val);
						}
					}}
				>
					<option value={12}>12 weeks</option>
					<option value={26}>26 weeks</option>
					<option value={52}>52 weeks</option>
				</select>
			</label>

			<label class="control-row">
				<span>Show trendline</span>
				<input
					type="checkbox"
					checked={trendlineEnabled}
					onchange={(e) => onTrendlineToggle((e.currentTarget as HTMLInputElement).checked)}
				/>
			</label>
		</div>

		<button
			type="button"
			class="apply-btn"
			disabled={!hasTrendline}
			onclick={onApplyTrendline}
		>
			Apply trendline to projections
		</button>
		{#if !hasTrendline}
			<p class="hint">Enable the trendline to project values into the planning horizon.</p>
		{/if}
	</div>

	<ul class="source-list">
		{#each panel.sourceLines as line}
			<li>{line}</li>
		{/each}
	</ul>
</SectionCard>

