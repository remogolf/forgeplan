<script lang="ts">
	import EmptyState from '$lib/components/common/EmptyState.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import type { MasterTimelineViewModel } from '$lib/viewmodels/cockpit/usability';

	let {
		model,
		selectedKey = null,
		highlightedKeys = [],
		onSelect = () => undefined
	} = $props<{
		model: MasterTimelineViewModel | null;
		selectedKey?: string | null;
		highlightedKeys?: string[];
		onSelect?: (key: string, anchor: Element) => void;
	}>();

	const rows = $derived(model?.rows ?? []);
	const ticks = $derived(model?.ticks ?? []);
	const todayLeftPercent = $derived(model?.todayLeftPercent ?? null);
	const totalDays = $derived(model?.totalDays ?? 1);

	let zoomLevel = $state<'day' | 'week' | 'month'>('week');

	const pixelsPerDay = $derived.by(() => {
		switch (zoomLevel) {
			case 'day': return 40;
			case 'week': return 10;
			case 'month': return 3;
			default: return 10;
		}
	});

	const timelinePx = $derived(Math.max(720, totalDays * pixelsPerDay));

	const visibleTicks = $derived.by(() => {
		return ticks.filter(tick => {
			if (zoomLevel === 'month') return tick.isMonthStart;
			if (zoomLevel === 'week') return tick.isWeekStart;
			// For 'day' view, showing a label every single day is too crowded,
			// so we show it for week starts, and perhaps mid-week depending on space.
			// To keep it simple, just show week starts and month starts in 'day' view as well,
			// or maybe show every day if there's enough space. Since 40px is a bit tight for a full date string,
			// we'll stick to week boundaries for the labels, but the gridlines will be daily.
			return tick.isWeekStart || tick.isMonthStart;
		});
	});

	function isHighlighted(key: string): boolean {
		return highlightedKeys.includes(key);
	}
</script>

<SectionCard
	title="Master Timeline (Gantt)"
	description="SO due dates, BO windows, PO timing, and warnings are shown in one time-phased view so the dependency chain stays visible."
	eyebrow="Timeline"
>
	{#if !model}
		<EmptyState
			title="No timeline items"
			message="The current planning slice does not contain dated SO, BO, PO, or warning items."
		/>
	{:else}
		<div class="legend">
			<div class="legend__item"><span class="legend__swatch legend__swatch--SO"></span> Sales orders</div>
			<div class="legend__item"><span class="legend__swatch legend__swatch--BO"></span> Build orders</div>
			<div class="legend__item"><span class="legend__swatch legend__swatch--PO"></span> POs &amp; recommendations</div>
			<div class="legend__item"><span class="legend__swatch legend__swatch--Warning"></span> Shortages and issues</div>
			<div class="legend__divider"></div>
			<div class="legend__item"><span class="legend__swatch legend__swatch--state-committed-open"></span> Committed (Open)</div>
			<div class="legend__item"><span class="legend__swatch legend__swatch--state-committed-completed"></span> Committed (Completed)</div>
			<div class="legend__item"><span class="legend__swatch legend__swatch--state-hypothetical"></span> Scenario (Suggested)</div>
			<div class="legend__item"><span class="legend__today"></span> Today</div>
		</div>

		<div class="zoom-controls">
			<span class="zoom-label">Zoom:</span>
			<button type="button" class="zoom-btn" class:active={zoomLevel === 'day'} onclick={() => zoomLevel = 'day'}>Day</button>
			<button type="button" class="zoom-btn" class:active={zoomLevel === 'week'} onclick={() => zoomLevel = 'week'}>Week</button>
			<button type="button" class="zoom-btn" class:active={zoomLevel === 'month'} onclick={() => zoomLevel = 'month'}>Month</button>
		</div>

		<div class="timeline-shell">
			<div class="timeline-header">
				<div class="timeline-header__lane">Item</div>
				<div class="timeline-header__scale" style={`width: ${timelinePx}px; background-size: ${pixelsPerDay}px 100%, auto; background-image: linear-gradient(90deg, var(--color-border) 1px, transparent 1px);`}>
					{#each visibleTicks as tick}
						<div class="tick" style={`left: ${tick.leftPercent}%`}>
							<span>{tick.label}</span>
						</div>
					{/each}

					{#if todayLeftPercent !== null}
						<div class="today-line" style={`left: ${todayLeftPercent}%`}>
							<span>Today</span>
						</div>
					{/if}
				</div>
			</div>

			{#each rows as row}
				<div class="timeline-lane">
					<div class="timeline-lane__label">
						<strong>{row.type}</strong>
						<span>{row.label}</span>
					</div>

					<div class="timeline-lane__track" style={`width: ${timelinePx}px; background-size: ${pixelsPerDay}px 100%, auto;`}>
						{#if todayLeftPercent !== null}
							<div class="today-line today-line--track" style={`left: ${todayLeftPercent}%`}></div>
						{/if}

						{#each row.events as item}
							<button
								type="button"
								class={`timeline-item timeline-item--${row.type} timeline-item--${item.status} timeline-item--${item.shape} state-${item.state}`}
								class:selected={selectedKey === item.entityKey}
								class:highlighted={isHighlighted(item.entityKey)}
								style={`left: ${item.leftPercent}%; ${item.shape === 'bar' ? `width: ${item.widthPercent}%;` : ''} top: 0.45rem;`}
								title={`${item.label} · ${item.startDate}${item.endDate !== item.startDate ? ` -> ${item.endDate}` : ''}`}
								data-cockpit-selectable
							onclick={(e) => onSelect(item.entityKey, e.currentTarget as Element)}
							>
								<span>{item.label}</span>
							</button>
						{/each}
					</div>
				</div>
			{/each}
		</div>

		<p class="timeline-note">
			Selecting any item highlights the full reachable chain across the timeline, shortage summary, and BO / PO / SO tables.
		</p>
	{/if}
</SectionCard>
