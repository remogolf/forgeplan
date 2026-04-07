<script lang="ts">
	import { formatDelayReasonLabel } from '$lib/viewmodels/cockpit/presentation';
	import type { DelayReasonCode } from '$lib/types/common';

	let { reason } = $props<{
		reason: Exclude<DelayReasonCode, 'none'>;
	}>();
</script>

<span class="reason-badge">{formatDelayReasonLabel(reason)}</span>

