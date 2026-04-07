<script lang="ts">
	let {
		status,
		label = status
	} = $props<{
		status: 'on-time' | 'delayed' | 'blocked' | 'warning' | 'covered' | 'late' | string;
		label?: string;
	}>();
</script>

<span class={`status-badge status-badge--${status}`}>{label}</span>

