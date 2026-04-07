<script lang="ts">
	import type { AppNavigationItem, NavigationGroupId } from '$lib/types/ui';

	let { navigationItems, currentPath } = $props<{
		navigationItems: AppNavigationItem[];
		currentPath: string;
	}>();

	let minimized = $state(false);

	function isActive(href: string): boolean {
		if (href === '/') {
			return currentPath === '/';
		}

		return currentPath === href || currentPath.startsWith(`${href}/`);
	}

	function itemsForGroup(group: NavigationGroupId): AppNavigationItem[] {
		return navigationItems.filter((item: AppNavigationItem) => item.group === group);
	}

	const primaryItems = $derived(itemsForGroup('primary'));
	const secondaryItems = $derived(itemsForGroup('secondary'));
</script>

<aside class="side-nav" class:minimized>
	<div class="side-nav__header">
		<div class="side-nav__brand">
			<p>FP3</p>
			{#if !minimized}
				<span>ForgePlan3 Dashboard</span>
			{/if}
		</div>
		<button
			type="button"
			class="side-nav__toggle"
			onclick={() => (minimized = !minimized)}
			aria-label={minimized ? 'Expand navigation' : 'Minimize navigation'}
		>
			<span class="chevron" class:flipped={minimized}></span>
		</button>
	</div>

	<nav aria-label="Primary" class="side-nav__nav">
		<div class="side-nav__group">
			{#if !minimized}
				<p class="side-nav__group-label">Planning</p>
			{/if}
			<ul>
				{#each primaryItems as item}
					<li>
						<a class:active={isActive(item.href)} href={item.href} title={minimized ? item.label : undefined}>
							<span class="dot"></span>
							{#if !minimized}
								<div class="side-nav__item-text">
									<strong>{item.label}</strong>
									<span>{item.description}</span>
								</div>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</div>

		<div class="side-nav__group">
			{#if !minimized}
				<p class="side-nav__group-label">Support</p>
			{/if}
			<ul>
				{#each secondaryItems as item}
					<li>
						<a class:active={isActive(item.href)} href={item.href} title={minimized ? item.label : undefined}>
							<span class="dot"></span>
							{#if !minimized}
								<div class="side-nav__item-text">
									<strong>{item.label}</strong>
									<span>{item.description}</span>
								</div>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</nav>

	<div class="side-nav__footer">
		<span>{minimized ? 'v0.1' : 'v0.0.1 ALPHA'}</span>
	</div>
</aside>

