<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { setContext } from 'svelte';
	import StaleDataBanner from '$lib/components/common/StaleDataBanner.svelte';
	import CockpitContextBar from '$lib/components/cockpit/CockpitContextBar.svelte';
	import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
	import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
	import type { CommittedDataSyncStatus } from '$lib/services/committed-data/sync-status';
	import { refreshCommittedBaseline } from '$lib/services/committed-data/refresh-baseline-client';
	import {
		buildMaterialPlanningCockpitView,
		type MaterialPlanningCockpitView
	} from '$lib/services/planning/build-material-planning-cockpit';
	import type { MaterialPlanningSeed } from '$lib/services/planning/create-material-planning-seed';
	import { loadDemandDraft } from '$lib/services/scenarios/demand-draft';
	import { planningDashboardStore } from '$lib/planning/stores/dashboard.store';
	import { selectionStore } from '$lib/stores/selection.store';
	import { scenarioStore } from '$lib/stores/scenario.store';
	import type { SyncStatusViewModel } from '$lib/viewmodels/cockpit/trust';
	import type { Snippet } from 'svelte';

	let {
		data,
		children
	} = $props<{
		data: {
			foundation: CommittedDataFoundation;
			seed: MaterialPlanningSeed;
			syncStatus: CommittedDataSyncStatus;
		};
		children: Snippet;
	}>();

	let previousFocusPartId = $state<string | null>(null);
	let previousSeedScenarioId = $state<string | null>(null);
	let isRefreshingBaseline = $state(false);
	let refreshError = $state<string | null>(null);

	$effect(() => {
		if (data.seed.scenario?.id && data.seed.scenario.id !== previousSeedScenarioId) {
			scenarioStore.initializeFromSeed(data.seed.scenario, data.seed.projectedDemandEntries);
			previousSeedScenarioId = data.seed.scenario.id;

			const draft = loadDemandDraft(data.seed.scenario.id);

			if (draft?.length) {
				scenarioStore.applyDraftEntries(draft);
			}
		}
	});

	const activeScenario = $derived.by(() => $scenarioStore.scenarioDraft ?? data.seed.scenario);
	const activeProjectedDemandEntries = $derived.by(
		() =>
			($scenarioStore.projectionEdits.length
				? $scenarioStore.projectionEdits
				: data.seed.projectedDemandEntries) as DemandProjectionEntry[]
	);
	const planningView = $derived.by(
		() =>
			buildMaterialPlanningCockpitView(data.foundation, {
				focusPartId: data.seed.focusPartId,
				scenario: activeScenario,
				projectedDemandEntries: activeProjectedDemandEntries
			}) as MaterialPlanningCockpitView
	);

	setContext('planningView', () => planningView);
	setContext('activeProjectedDemandEntries', () => activeProjectedDemandEntries);
	setContext('activeScenario', () => activeScenario);

	const syncView = $derived.by((): SyncStatusViewModel => {
		const tone: SyncStatusViewModel['tone'] =
			data.syncStatus.currentState === 'failed'
				? 'danger'
				: data.syncStatus.isStale
					? 'warning'
					: 'neutral';
		const label =
			data.syncStatus.currentState === 'failed'
				? 'Sync Failed'
				: data.syncStatus.isStale
					? 'Stale Baseline'
					: 'Baseline Fresh';
		const freshnessLabel =
			data.syncStatus.freshnessMinutes === null
				? 'Freshness unknown'
				: `${data.syncStatus.freshnessMinutes} minute(s) old`;

		return {
			label,
			tone,
			currentState: data.syncStatus.currentState,
			source: data.syncStatus.source,
			lastAttemptedAt: data.syncStatus.lastAttemptedAt,
			lastSuccessfulSyncAt: data.syncStatus.lastSuccessfulSyncAt,
			freshnessLabel,
			baselineFingerprint: data.syncStatus.baselineFingerprint,
			isStale: data.syncStatus.isStale,
			lastSyncError: data.syncStatus.lastSyncError,
			message:
				data.syncStatus.lastSyncError ??
				data.syncStatus.staleMessage ??
				(data.syncStatus.source === 'cached'
					? 'Using the latest cached committed baseline.'
					: 'Using the latest live committed baseline.')
		};
	});

	$effect(() => {
		if (planningView.focusPartId && planningView.focusPartId !== previousFocusPartId) {
			planningDashboardStore.reset();
			selectionStore.reset();
			previousFocusPartId = planningView.focusPartId;
		}
	});

	async function refreshBaseline(): Promise<void> {
		if (isRefreshingBaseline) {
			return;
		}

		isRefreshingBaseline = true;
		refreshError = null;

		try {
			await refreshCommittedBaseline();
			await invalidateAll();
		} catch (error) {
			refreshError =
				error instanceof Error
					? error.message
					: 'Unable to refresh committed baseline data from InvenTree.';
		} finally {
			isRefreshingBaseline = false;
		}
	}
</script>

<div class="workspace-layout">
	<header class="workspace-header-area">
		<CockpitContextBar
			options={planningView.focusOptions}
			selectedId={planningView.focusPartId}
			generatedAt={data.foundation.generatedAt}
			scenarioName={activeScenario?.name ?? 'Planning scenario'}
			hasUnsavedChanges={$scenarioStore.hasUnsavedChanges}
			syncLabel={syncView.label}
			syncTone={syncView.tone}
			summaryCards={[]}
			onRefresh={refreshBaseline}
			isRefreshing={isRefreshingBaseline}
			{refreshError}
		/>

		<StaleDataBanner sync={syncView} />
	</header>

	<main class="workspace-content">
		{@render children()}
	</main>
</div>

