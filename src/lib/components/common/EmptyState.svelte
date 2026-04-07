<script lang="ts">
	let { title, message } = $props<{
		title: string;
		message: string;
	}>();
</script>

<div class="empty-state">
	<strong>{title}</strong>
	<p>{message}</p>
</div>

