<script lang="ts">
	let { data } = $props();
</script>

<svelte:head>
	<title>Committed Foundation Audit</title>
</svelte:head>

<section class="page">
	<header class="hero">
		<p class="eyebrow">Developer Verification</p>
		<h1>Committed Data Foundation</h1>
		<p>
			Sanitized snapshot of the normalized committed baseline and capability report loaded from
			InvenTree.
		</p>
	</header>

	<section class="card">
		<h2>Connection</h2>
		<p>Base URL: {data.auth.baseUrl}</p>
		<p>Authenticated: {data.auth.authenticated ? 'yes' : 'no'}</p>
		<p>User: {data.auth.userName ?? 'unknown'}</p>
		<p>Generated at: {data.generatedAt}</p>
	</section>

	<section class="card">
		<h2>Counts</h2>
		<div class="grid">
			{#each Object.entries(data.counts) as [key, value]}
				<div class="metric">
					<span>{key}</span>
					<strong>{value}</strong>
				</div>
			{/each}
		</div>
	</section>

	<section class="card">
		<h2>Issues</h2>
		{#if data.report.issues.length === 0}
			<p>No normalization issues were reported.</p>
		{:else}
			<ul>
				{#each data.report.issues as issue}
					<li>{issue.scope} · {issue.severity} · {issue.message} ({issue.recordType} #{issue.recordId})</li>
				{/each}
			</ul>
		{/if}
	</section>

	{#each Object.entries(data.report).filter(([key]) => key !== 'generatedAt' && key !== 'issues') as [key, section]}
		<section class="card">
			<h2>{key}</h2>
			<p>Endpoints: {section.endpoints.join(', ')}</p>
			<p>Raw records: {section.totalRawRecords}</p>
			<p>Normalized records: {section.totalNormalizedRecords}</p>

			<h3>Fields</h3>
			<ul>
				{#each section.fields as field}
					<li>{field.field}: present {field.present}, missing {field.missing}</li>
				{/each}
			</ul>

			{#if section.observedStatuses.length > 0}
				<h3>Statuses</h3>
				<ul>
					{#each section.observedStatuses as status}
						<li>{status.code} · {status.label} · {status.count}</li>
					{/each}
				</ul>
			{/if}

			<h3>Usable</h3>
			<ul>
				{#each section.usableData as item}
					<li>{item}</li>
				{/each}
			</ul>

			<h3>Ambiguities</h3>
			<ul>
				{#each section.ambiguousData as item}
					<li>{item}</li>
				{/each}
			</ul>

			{#if section.missingData.length > 0}
				<h3>Missing</h3>
				<ul>
					{#each section.missingData as item}
						<li>{item}</li>
					{/each}
				</ul>
			{/if}

			<h3>Assumptions</h3>
			<ul>
				{#each section.assumptions as item}
					<li>{item}</li>
				{/each}
			</ul>
		</section>
	{/each}
</section>

