<script lang="ts">
	import type { DemandSummaryMetricViewModel } from '$lib/viewmodels/demand/page';

	let { metrics = [] } = $props<{ metrics?: DemandSummaryMetricViewModel[] }>();
</script>

<section class="summary-strip">
	{#each metrics as metric}
		<div class={`summary-card summary-card--${metric.tone}`}>
			<span>{metric.label}</span>
			<strong>{metric.value}</strong>
		</div>
	{/each}
</section>

