<script lang="ts">
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import { appMeta } from '$lib/config/app-config';
	import { featureFlags } from '$lib/config/feature-flags';
</script>

<svelte:head>
	<title>{appMeta.name} | Settings</title>
</svelte:head>

<div class="page-grid">
	<SectionCard
		title="Application Settings"
		description="This route is reserved for app configuration, feature gates, and future InvenTree connection settings."
		eyebrow="Settings"
	>
		<ul>
			<li>Integration credentials should be read from environment configuration, not embedded in routes.</li>
			<li>Feature flags are typed and centralized under `src/lib/config`.</li>
			<li>Live connection and auth flows are intentionally not implemented yet.</li>
		</ul>
	</SectionCard>

	<SectionCard
		title="Current Feature Flags"
		description="These flags only express scaffold state; they are not runtime access control."
		eyebrow="Config"
	>
		<pre>{JSON.stringify(featureFlags, null, 2)}</pre>
	</SectionCard>
</div>

