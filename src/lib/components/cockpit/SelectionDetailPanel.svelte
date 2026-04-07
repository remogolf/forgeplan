<script lang="ts">
	import StatusBadge from '$lib/components/common/StatusBadge.svelte';
	import ReasonBadge from '$lib/components/common/ReasonBadge.svelte';
	import type { CockpitSelectionDetailViewModel } from '$lib/viewmodels/cockpit/usability';

	let {
		detail = null,
		anchorRect = null,
		onSelect = () => undefined,
		onClear = () => undefined
	} = $props<{
		detail?: CockpitSelectionDetailViewModel | null;
		anchorRect?: DOMRect | null;
		onSelect?: (key: string, anchor?: Element) => void;
		onClear?: () => void;
	}>();

	let pos = $state({ top: 0, left: 0 });
	let isDragging = $state(false);
	let hasUserMoved = $state(false);
	let dragOffset = { x: 0, y: 0 };

	$effect(() => {
		// Only auto-position if the user hasn't manually moved the panel yet.
		if (anchorRect && !isDragging && !hasUserMoved) {
			pos = {
				top: anchorRect.bottom + window.scrollY + 8,
				left: Math.min(anchorRect.left, window.innerWidth - 360)
			};
		}

		// Reset the "moved" flag when the panel is closed so it starts
		// near the anchor again on the next fresh open.
		if (!detail) {
			hasUserMoved = false;
		}
	});

	function onMouseDown(e: MouseEvent) {
		// Only allow dragging from the header or kind label
		const target = e.target as HTMLElement;
		if (!target.closest('.selection-detail-panel__header')) return;
		if (target.closest('button')) return; // Don't drag if clicking the close button

		isDragging = true;
		hasUserMoved = true;
		dragOffset = {
			x: e.clientX - pos.left,
			y: e.clientY - pos.top
		};

		window.addEventListener('mousemove', onMouseMove);
		window.addEventListener('mouseup', onMouseUp);
	}

	function onMouseMove(e: MouseEvent) {
		if (!isDragging) return;
		pos = {
			top: e.clientY - dragOffset.y,
			left: e.clientX - dragOffset.x
		};
	}

	function onMouseUp() {
		isDragging = false;
		window.removeEventListener('mousemove', onMouseMove);
		window.removeEventListener('mouseup', onMouseUp);
	}

	const style = $derived(`top: ${pos.top}px; left: ${pos.left}px; cursor: ${isDragging ? 'grabbing' : 'default'};`);
</script>

{#if detail}
	<div
		class="selection-detail-panel"
		{style}
		data-inspect-popover
		role="dialog"
		aria-label="Selection detail"
		onmousedown={onMouseDown}
	>
		<div class="selection-detail-panel__header" style="cursor: grab;">
			<span class="selection-detail-panel__kind">{detail.kindLabel}</span>
			<button
				type="button"
				class="selection-detail-panel__close"
				onclick={onClear}
				aria-label="Close"
			>×</button>
		</div>

		<h3 class="selection-detail-panel__title">{detail.title}</h3>
		<StatusBadge status={detail.status} />

		{#if detail.reasonCodes.length > 0}
			<div class="selection-detail-panel__reasons">
				{#each detail.reasonCodes as reason}
					<ReasonBadge {reason} />
				{/each}
			</div>
		{/if}

		{#if detail.facts.length > 0}
			<dl class="selection-detail-panel__facts">
				{#each detail.facts as fact}
					<dt>{fact.label}</dt>
					<dd>{fact.value}</dd>
				{/each}
			</dl>
		{/if}

		{#if detail.explanationLines.length > 0}
			<ul class="selection-detail-panel__explanation">
				{#each detail.explanationLines as line}
					<li>{line}</li>
				{/each}
			</ul>
		{/if}

		{#if detail.relatedGroups.length > 0}
			<div class="selection-detail-panel__related">
				{#each detail.relatedGroups as group}
					{#if group.items.length > 0}
						<div class="selection-detail-panel__related-group">
							<h4>{group.label}</h4>
							<ul>
								{#each group.items as item}
									<li>
										<button
											type="button"
											class="link-btn"
											onclick={(e) => onSelect(item.key, e.currentTarget as Element)}
										>
											{item.label}
										</button>
										<StatusBadge status={item.status} />
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				{/each}
			</div>
		{/if}
	</div>
{/if}
