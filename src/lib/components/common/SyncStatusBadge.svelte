<script lang="ts">
	let { label, tone } = $props<{
		label: string;
		tone: 'neutral' | 'warning' | 'danger';
	}>();
</script>

<span class={`sync-badge sync-badge--${tone}`}>
	<span class="sync-badge__dot"></span>
	{label}
</span>

