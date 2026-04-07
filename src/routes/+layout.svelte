<script lang="ts">
	import { page } from '$app/state';
	import '../app.css';
	import favicon from '$lib/assets/favicon.svg';
	import AppShell from '$lib/components/layout/AppShell.svelte';
	import { appMeta, appNavigation } from '$lib/config/app-config';
	import type { Snippet } from 'svelte';

	let { children } = $props<{ children: Snippet }>();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{appMeta.name}</title>
	<meta name="description" content={appMeta.tagline} />
</svelte:head>

<AppShell
	appName={appMeta.name}
	appTagline={appMeta.tagline}
	navigationItems={appNavigation}
	currentPath={page.url.pathname}
>
	{@render children()}
</AppShell>
