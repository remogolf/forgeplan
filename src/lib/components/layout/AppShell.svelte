<script lang="ts">
	import type { Snippet } from 'svelte';
	import SideNav from '$lib/components/navigation/SideNav.svelte';
	import TopBar from '$lib/components/layout/TopBar.svelte';
	import type { AppNavigationItem } from '$lib/types/ui';

	let {
		appName,
		appTagline,
		navigationItems,
		currentPath,
		children
	} = $props<{
		appName: string;
		appTagline: string;
		navigationItems: AppNavigationItem[];
		currentPath: string;
		children?: Snippet;
	}>();
</script>

<div class="app-shell">
	<SideNav {navigationItems} {currentPath} />

	<div class="app-shell__body">
		<TopBar title={appName} subtitle={appTagline} />

		<main class="app-shell__content">
			{#if children}
				{@render children()}
			{/if}
		</main>
	</div>
</div>

