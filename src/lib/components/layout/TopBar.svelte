<script lang="ts">
	let { title, subtitle } = $props<{
		title: string;
		subtitle: string;
	}>();
</script>

<header class="top-bar">
	<div>
		<p class="top-bar__eyebrow">Internal Planning Application</p>
		<h1>{title}</h1>
		<p class="top-bar__subtitle">{subtitle}</p>
	</div>
	<div class="top-bar__status">
		<span>Cockpit-first workspace</span>
	</div>
</header>

