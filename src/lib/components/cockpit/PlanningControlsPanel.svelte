<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { ScenarioQuantityRule } from '$lib/domain/planning/scenario';
	import type { PlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';
	import CapacityControls from '$lib/components/cockpit/CapacityControls.svelte';
	import LeadTimeControls from '$lib/components/cockpit/LeadTimeControls.svelte';
	import PolicyFlagsControls from '$lib/components/cockpit/PolicyFlagsControls.svelte';
	import QuantityRulesPanel from '$lib/components/cockpit/QuantityRulesPanel.svelte';
	import ScenarioHeader from '$lib/components/cockpit/ScenarioHeader.svelte';
	import ScenarioPersistencePanel from '$lib/components/cockpit/ScenarioPersistencePanel.svelte';
	import HorizonControls from '$lib/components/cockpit/HorizonControls.svelte';

	let {
		model,
		collapsible = false,
		onMetadataChange = () => undefined,
		onHorizonWeeksChange = () => undefined,
		onLookbackWeeksChange = () => undefined,
		onResetHorizon = () => undefined,
		onDefaultCapacityChange = () => undefined,
		onBucketCapacityChange = () => undefined,
		onResetBucketCapacity = () => undefined,
		onLeadTimeChange = () => undefined,
		onResetLeadTime = () => undefined,
		onQuantityRuleChange = () => undefined,
		onResetQuantityRule = () => undefined,
		onCapacitySmoothingHorizonWeeksChange = () => undefined,
		onSaveScenario = () => undefined,
		onLoadScenario = () => undefined,
		onDuplicateScenario = () => undefined,
		onResetScenario = () => undefined
	} = $props<{
		model: PlanningControlsViewModel;
		onMetadataChange?: (updates: { name?: string; description?: string; notes?: string | null }) => void;
		onHorizonWeeksChange?: (value: string) => void;
		onLookbackWeeksChange?: (value: string) => void;
		onResetHorizon?: () => void;
		onDefaultCapacityChange?: (value: string) => void;
		onBucketCapacityChange?: (bucketKey: string, value: string) => void;
		onResetBucketCapacity?: (bucketKey: string) => void;
		onLeadTimeChange?: (
			row: PlanningControlsViewModel['leadTimes']['rows'][number],
			value: string
		) => void;
		onResetLeadTime?: (row: PlanningControlsViewModel['leadTimes']['rows'][number]) => void;
		onQuantityRuleChange?: (
			partId: string,
			field: keyof Pick<ScenarioQuantityRule, 'minimumOrderQuantity' | 'orderMultiple' | 'lotSize'>,
			value: string
		) => void;
		onResetQuantityRule?: (
			partId: string,
			field: keyof Pick<ScenarioQuantityRule, 'minimumOrderQuantity' | 'orderMultiple' | 'lotSize'>
		) => void;
		onCapacitySmoothingHorizonWeeksChange?: (value: string) => void;
		onSaveScenario?: () => void;
		onLoadScenario?: (scenarioId: string) => void;
		onDuplicateScenario?: () => void;
		onResetScenario?: () => void;
		collapsible?: boolean;
	}>();
</script>

<SectionCard
	title="Planning Controls"
	description="Edit scenario assumptions that drive the existing planning pipeline: capacity, lead times, and quantity rules. Baseline values stay visible next to scenario overrides."
	eyebrow="Controls"
	{collapsible}
>
	<div class="panel-stack">
		<ScenarioHeader model={model.header} {onMetadataChange} />
		<ScenarioPersistencePanel
			model={model.persistence}
			onSave={onSaveScenario}
			onLoad={onLoadScenario}
			onDuplicate={onDuplicateScenario}
			onReset={onResetScenario}
		/>
		<HorizonControls
			horizon={model.horizon}
			{onHorizonWeeksChange}
			{onLookbackWeeksChange}
			{onResetHorizon}
		/>
		<CapacityControls
			capacity={model.capacity}
			{onDefaultCapacityChange}
			{onBucketCapacityChange}
			{onResetBucketCapacity}
		/>
		<LeadTimeControls
			leadTimes={model.leadTimes}
			{onLeadTimeChange}
			{onResetLeadTime}
		/>
		<QuantityRulesPanel
			quantityRules={model.quantityRules}
			onRuleChange={onQuantityRuleChange}
			onResetRule={onResetQuantityRule}
		/>
		<PolicyFlagsControls
			policyFlags={model.policyFlags}
			{onCapacitySmoothingHorizonWeeksChange}
		/>
	</div>
</SectionCard>

