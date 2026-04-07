<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import { appMeta, planningBackbone } from '$lib/config/app-config';
</script>

<svelte:head>
	<title>{appMeta.name} | Home</title>
</svelte:head>

<div class="page-grid">
	<SectionCard
		title="Planning Dashboard"
		description="This MVP exists to answer one question: given projected SO demand, stock, BO capacity, BOM demand, and PO lead times, what can we deliver, what must we build, and what must we buy?"
		eyebrow="Home"
	>
		<div class="cta-stack">
			<a href="/cockpit" class="primary-link">Open Planning Worksheet</a>
		</div>
	</SectionCard>

	<SectionCard
		title="Planning Chain"
		description="The app is being rebuilt around this single causality chain."
		eyebrow="Flow"
	>
		<ol>
			{#each planningBackbone as step}
				<li>{step}</li>
			{/each}
		</ol>
	</SectionCard>
</div>

