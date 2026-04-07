<script lang="ts">
	import { browser } from '$app/environment';
	import BORecommendationTable from '$lib/components/bo/BORecommendationTable.svelte';
	import MasterTimeline from '$lib/components/cockpit/MasterTimeline.svelte';
	import PlanningControlsPanel from '$lib/components/cockpit/PlanningControlsPanel.svelte';
	import SelectionDetailPanel from '$lib/components/cockpit/SelectionDetailPanel.svelte';
	import DemandPanel from '$lib/components/demand/DemandPanel.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import FGPlanPanel from '$lib/components/cockpit/FGPlanPanel.svelte';
	import ShortageSummaryPanel from '$lib/components/cockpit/ShortageSummaryPanel.svelte';
	import ComponentStockChartPanel from '$lib/components/cockpit/ComponentStockChartPanel.svelte';
	import POPlanPanel from '$lib/components/po/POPlanPanel.svelte';
	import PORecommendationTable from '$lib/components/po/PORecommendationTable.svelte';
	import SOImpactTable from '$lib/components/so/SOImpactTable.svelte';
	import AssumptionSummaryPanel from '$lib/components/cockpit/AssumptionSummaryPanel.svelte';
	import DataQualityWarningsPanel from '$lib/components/cockpit/DataQualityWarningsPanel.svelte';
	import { appMeta } from '$lib/config/app-config';
	import {
		buildMaterialPlanningCockpitView
	} from '$lib/services/planning/build-material-planning-cockpit';
	import { selectionStore } from '$lib/stores/selection.store';
	import { scenarioStore } from '$lib/stores/scenario.store';
	import { buildPlanningDashboardViewModel } from '$lib/planning/viewmodels/dashboard';
	import PlanningStateDebugPanel from '$lib/planning/debug/PlanningStateDebugPanel.svelte';
	import { planningDashboardStore } from '$lib/planning/stores/dashboard.store';
	import { buildPlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';
	import { buildCockpitUsabilityViewModel } from '$lib/viewmodels/cockpit/usability';
	import { buildAssumptionSummaryViewModel } from '$lib/viewmodels/cockpit/assumptions';
	import type { ScenarioQuantityRule } from '$lib/domain/planning/scenario';
	import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
	import {
		listScenarioSessionSummaries,
		loadScenarioSession,
		saveScenarioSession
	} from '$lib/services/scenarios/session';
	import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
	import type { MaterialPlanningSeed } from '$lib/services/planning/create-material-planning-seed';
	import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
	import type { ISODateString, DayBucketKey } from '$lib/types/common';

	let { data } = $props<{
		data: {
			foundation: CommittedDataFoundation;
			seed: MaterialPlanningSeed;
		};
	}>();

	const today = new Date().toISOString().slice(0, 10) as ISODateString;

	// Derive active scenario and projections directly from the store so that any
	// scenario mutation (horizon change, lead-time override, etc.) immediately
	// re-runs the planning pipeline without relying on cross-component context.
	const activeScenario = $derived($scenarioStore.scenarioDraft ?? data.seed.scenario);
	const activeProjectedDemandEntries = $derived(
		($scenarioStore.projectionEdits.length
			? $scenarioStore.projectionEdits
			: data.seed.projectedDemandEntries) as DemandProjectionEntry[]
	);
	const planningView = $derived(
		buildMaterialPlanningCockpitView(data.foundation, {
			focusPartId: data.seed.focusPartId,
			scenario: activeScenario,
			projectedDemandEntries: activeProjectedDemandEntries
		})
	);

	let loadedSavedScenarioFocusPartId = $state<string | null>(null);

	const dashboard = $derived(
		buildPlanningDashboardViewModel({
			planningView,
			parts: data.foundation.parts,
			projectedDemandEntries: activeProjectedDemandEntries,
			today
		})
	);
	const controlsModel = $derived(
		buildPlanningControlsViewModel({
			baselineScenario: $scenarioStore.baselineScenario,
			currentScenario: $scenarioStore.scenarioDraft ?? activeScenario,
			baselineLeadTimes: data.foundation.leadTimes,
			supplierParts: planningView.stateGraph?.rawInputs.supplierParts ?? data.foundation.supplierParts,
			parts: data.foundation.parts,
			boms: data.foundation.boms,
			state: $scenarioStore
		})
	);
	const usabilityModel = $derived(
		dashboard
			? buildCockpitUsabilityViewModel({
					planningView,
					dashboard,
					selectedKey: $selectionStore.selectedKey,
					today
				})
			: null
	);

	const assumptionsModel = $derived(
		$scenarioStore.baselineScenario
			? buildAssumptionSummaryViewModel({
					baseline: $scenarioStore.baselineScenario,
					current: $scenarioStore.scenarioDraft ?? activeScenario
				})
			: null
	);

	$effect(() => {
		if (!browser) {
			return;
		}

		const focusPartId = dashboard.focusPart?.id ?? null;

		if (focusPartId === loadedSavedScenarioFocusPartId) {
			return;
		}

		scenarioStore.setSavedScenarios(listScenarioSessionSummaries(focusPartId));
		loadedSavedScenarioFocusPartId = focusPartId;
	});

	function onProjectionQuantityChange(entryId: string, quantity: number): void {
		scenarioStore.setProjectionQuantity(entryId, quantity);
	}

	function onScenarioMetadataChange(updates: {
		name?: string;
		description?: string;
		notes?: string | null;
	}): void {
		scenarioStore.setScenarioMetadata(updates);
	}

	function onLeadTimeChange(
		row: ReturnType<typeof buildPlanningControlsViewModel>['leadTimes']['rows'][number],
		value: string
	): void {
		if (row.subjectType === 'finished-good') {
			scenarioStore.setLeadTimeOverride(
				{
					subjectType: 'finished-good',
					subjectId: row.subjectId,
					partId: row.subjectId,
					supplierId: null,
					label: row.label
				},
				value
			);
			return;
		}

		const supplierPart = data.foundation.supplierParts.find(
			(candidate: SupplierPart) => candidate.id === row.subjectId
		);

		scenarioStore.setLeadTimeOverride(
			{
				subjectType: 'supplier-part',
				subjectId: row.subjectId,
				partId: supplierPart?.partId ?? null,
				supplierId: supplierPart?.supplierId ?? null,
				label: row.label
			},
			value
		);
	}

	function onResetLeadTime(
		row: ReturnType<typeof buildPlanningControlsViewModel>['leadTimes']['rows'][number]
	): void {
		onLeadTimeChange(row, '');
	}

	function onQuantityRuleChange(
		partId: string,
		field: keyof Pick<ScenarioQuantityRule, 'minimumOrderQuantity' | 'orderMultiple' | 'lotSize'>,
		value: string
	): void {
		scenarioStore.setQuantityRuleField(partId, field, value);
	}

	function onResetQuantityRule(
		partId: string,
		field: keyof Pick<ScenarioQuantityRule, 'minimumOrderQuantity' | 'orderMultiple' | 'lotSize'>
	): void {
		scenarioStore.setQuantityRuleField(partId, field, '');
	}

	function onSaveScenario(): void {
		if (!browser) {
			return;
		}

		const scenario = $scenarioStore.scenarioDraft ?? activeScenario;

		if (!scenario) {
			return;
		}

		const result = saveScenarioSession({
			scenario,
			projectedDemandEntries: activeProjectedDemandEntries
		});

		scenarioStore.setSavedScenarios(result.summaries);
		scenarioStore.markSaved(result.savedScenario);
	}

	function onLoadScenario(scenarioId: string): void {
		if (!browser) {
			return;
		}

		const baselineScenario = $scenarioStore.baselineScenario;

		if (!baselineScenario) {
			return;
		}

		const loaded = loadScenarioSession({
			scenarioId,
			baselineScenario
		});

		if (!loaded) {
			return;
		}

		scenarioStore.setSavedScenarios(loaded.summaries);
		scenarioStore.loadPersistedScenario({
			scenario: loaded.scenario,
			projectedDemandEntries: loaded.projectedDemandEntries,
			baselineMismatchMessage: loaded.baselineMismatchMessage,
			lastSavedAt: loaded.lastSavedAt
		});
	}

	function onSelectCockpitKey(key: string, anchor?: Element): void {
		const wasSelected = $selectionStore.selectedKey === key;
		selectionStore.toggle(key);
		if (wasSelected) {
			anchorRect = null;
		} else if (anchor) {
			anchorRect = anchor.getBoundingClientRect();
		}
	}

	let anchorRect = $state<DOMRect | null>(null);

	function onDismissInspect(): void {
		selectionStore.reset();
		anchorRect = null;
	}

	function onWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') onDismissInspect();
	}

	function onWindowMousedown(event: MouseEvent): void {
		const target = event.target as Element | null;
		if (!target) return;
		const inSelectable = !!target.closest('[data-cockpit-selectable]');
		const inPopover = !!target.closest('[data-inspect-popover]');
		if (!inSelectable && !inPopover) onDismissInspect();
	}
</script>

<svelte:head>
	<title>{appMeta.name} | Cockpit</title>
</svelte:head>

<div class="page-shell page-shell--wide cockpit-workspace">
	<header class="page-header visually-hidden">
		<h1>Planning Worksheet</h1>
	</header>

	<MasterTimeline
		model={usabilityModel?.timeline ?? null}
		selectedKey={usabilityModel?.selectedKey ?? null}
		highlightedKeys={usabilityModel?.highlightedKeys ?? []}
		onSelect={onSelectCockpitKey}
	/>

	<div class="cockpit-panel-stack">
		<PlanningControlsPanel
			collapsible
			model={controlsModel}
			onMetadataChange={onScenarioMetadataChange}
			onHorizonWeeksChange={(value: string) => scenarioStore.setHorizonWeeks(value)}
			onLookbackWeeksChange={(value: string) => scenarioStore.setLookbackWeeks(value)}
			onResetHorizon={() => scenarioStore.resetToBaseline()}
			onDefaultCapacityChange={(value: string) => scenarioStore.setDefaultCapacityUnits(value)}
			onBucketCapacityChange={(bucketKey: string, value: string) =>
				scenarioStore.setBucketCapacityOverride(bucketKey as DayBucketKey, value)}
			onResetBucketCapacity={(bucketKey: string) =>
				scenarioStore.setBucketCapacityOverride(bucketKey as DayBucketKey, '')}
			{onLeadTimeChange}
			{onResetLeadTime}
			{onQuantityRuleChange}
			{onResetQuantityRule}
			onCapacitySmoothingHorizonWeeksChange={(value: string) =>
				scenarioStore.setCapacitySmoothingHorizonWeeks(value)}
			{onSaveScenario}
			{onLoadScenario}
			onDuplicateScenario={() => scenarioStore.duplicateCurrentScenario()}
			onResetScenario={() => scenarioStore.resetToBaseline()}
		/>

		<DemandPanel
			collapsible
			timeline={dashboard.demandTimeline}
			projectedDemandEntries={dashboard.projectedDemandEntries}
			feasibleWindowByBucket={dashboard.projectedDemandFeasibleWindows}
			part={dashboard.focusPart}
			{onProjectionQuantityChange}
		/>

		<FGPlanPanel collapsible model={dashboard.fgTransition} />

		<ShortageSummaryPanel
			collapsible
			summaryCards={dashboard.shortageSummaryCards}
			componentShortages={dashboard.componentShortages}
			issues={dashboard.issues}
			selectedKey={usabilityModel?.selectedKey ?? null}
			highlightedKeys={usabilityModel?.highlightedKeys ?? []}
			onSelect={onSelectCockpitKey}
		/>

		<ComponentStockChartPanel
			collapsible
			charts={dashboard.componentStockCharts}
		/>

		<POPlanPanel
			collapsible
			componentPlans={planningView.componentPlans}
			purchasePlans={planningView.purchasePlans}
			parts={data.foundation.parts}
		/>

		<SectionCard
			title="Build Recommendations"
			description="FG shortages become required new BO output. Capacity and material feasibility determine when those builds can actually complete."
			eyebrow="Build"
			collapsible
		>
			<BORecommendationTable
				rows={dashboard.buildOrders}
				selectedKey={usabilityModel?.selectedKey ?? null}
				highlightedKeys={usabilityModel?.highlightedKeys ?? []}
				onSelect={onSelectCockpitKey}
			/>
		</SectionCard>

		<SectionCard
			title="Purchase Recommendations"
			description="Component shortages become PO demand. Lead time and supplier readiness determine whether material can support the build plan on time."
			eyebrow="Buy"
			collapsible
		>
			<PORecommendationTable
				rows={dashboard.purchaseRecommendations}
				selectedKey={usabilityModel?.selectedKey ?? null}
				highlightedKeys={usabilityModel?.highlightedKeys ?? []}
				onSelect={onSelectCockpitKey}
			/>
		</SectionCard>

		<SectionCard
			title="Sales Order Outcome"
			description="Business-facing result: original promise, feasible date, and root-cause delay status after capacity and material correction."
			eyebrow="Deliver"
			collapsible
		>
			<SOImpactTable
				rows={dashboard.salesOrderImpacts}
				selectedKey={usabilityModel?.selectedKey ?? null}
				highlightedKeys={usabilityModel?.highlightedKeys ?? []}
				onSelect={onSelectCockpitKey}
			/>
		</SectionCard>

		<DataQualityWarningsPanel collapsible issues={planningView.issues} />

		<AssumptionSummaryPanel collapsible model={assumptionsModel} />
	</div>

	<PlanningStateDebugPanel
		model={dashboard.debug}
		open={$planningDashboardStore.showDebug}
		activeStateId={$planningDashboardStore.activeDebugStateId}
		onToggle={() => planningDashboardStore.toggleDebug()}
		onSelectState={(id) => planningDashboardStore.setActiveDebugState(id)}
	/>

	<SelectionDetailPanel
		detail={usabilityModel?.selectedDetail ?? null}
		{anchorRect}
		onSelect={onSelectCockpitKey}
		onClear={onDismissInspect}
	/>
</div>

<svelte:window onkeydown={onWindowKeydown} onmousedown={onWindowMousedown} />

