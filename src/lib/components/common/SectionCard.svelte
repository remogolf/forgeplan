<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		description = '',
		eyebrow = '',
		collapsible = false,
		children
	} = $props<{
		title: string;
		description?: string;
		eyebrow?: string;
		collapsible?: boolean;
		children?: Snippet;
	}>();

	let open = $state(true);
</script>

<section class="section-card" class:is-collapsible={collapsible} class:is-collapsed={collapsible && !open}>
	<header class="section-card__header">
		{#if eyebrow}
			<p class="section-card__eyebrow">{eyebrow}</p>
		{/if}
		{#if collapsible}
			<button class="section-card__toggle-btn" onclick={() => (open = !open)} aria-expanded={open}>
				<h2 class="section-card__title">{title}</h2>
				<span class="section-card__chevron" aria-hidden="true">{open ? '▾' : '▸'}</span>
			</button>
		{:else}
			<h2 class="section-card__title">{title}</h2>
		{/if}
		{#if description && (!collapsible || open)}
			<p class="section-card__description">{description}</p>
		{/if}
	</header>

	{#if !collapsible || open}
		<div class="section-card__body">
			{#if children}
				{@render children()}
			{/if}
		</div>
	{/if}
</section>

