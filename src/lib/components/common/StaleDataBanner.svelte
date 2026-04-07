<script lang="ts">
	import type { SyncStatusViewModel } from '$lib/viewmodels/cockpit/trust';

	let { sync } = $props<{
		sync: SyncStatusViewModel;
	}>();
</script>

{#if sync.isStale || sync.currentState === 'failed'}
	<div class={`stale-banner stale-banner--${sync.tone}`}>
		<div class="stale-banner__content">
			<strong>{sync.label}</strong>
			<p>{sync.message}</p>
		</div>
		<div class="stale-banner__meta">
			<span>Last success: {sync.lastSuccessfulSyncAt ?? 'Never'}</span>
		</div>
	</div>
{/if}

