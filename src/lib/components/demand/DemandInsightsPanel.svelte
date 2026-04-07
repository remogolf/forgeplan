<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { DemandInsightViewModel } from '$lib/viewmodels/demand/page';

	let { insights = [] } = $props<{ insights?: DemandInsightViewModel[] }>();
</script>

<SectionCard
	title="Demand Insights"
	description="Small deterministic callouts help spot spikes, overrides, and quiet weeks without adding forecasting logic."
	eyebrow="Insights"
>
	<div class="insight-list">
		{#each insights as insight}
			<article class:insight={true} class:insight--warning={insight.tone === 'warning'}>
				<header>
					<strong>{insight.label}</strong>
					<span>{insight.value}</span>
				</header>
				<p>{insight.note}</p>
			</article>
		{/each}
	</div>
</SectionCard>

