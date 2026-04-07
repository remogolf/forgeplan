<script lang="ts">
	import { getContext } from 'svelte';
	import BORecommendationTable from '$lib/components/bo/BORecommendationTable.svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import { appMeta } from '$lib/config/app-config';
	import { buildPlanningDashboardViewModel } from '$lib/planning/viewmodels/dashboard';
	import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';
	import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
	import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
	import type { ISODateString } from '$lib/types/common';

	let { data } = $props<{
		data: {
			foundation: CommittedDataFoundation;
		};
	}>();

	const today = new Date().toISOString().slice(0, 10) as ISODateString;
	const getPlanningView = getContext<() => MaterialPlanningCockpitView>('planningView');
	const getActiveProjectedDemandEntries =
		getContext<() => DemandProjectionEntry[]>('activeProjectedDemandEntries');

	const planningView = $derived.by(getPlanningView);
	const activeProjectedDemandEntries = $derived.by(getActiveProjectedDemandEntries);
	const dashboard = $derived.by(() =>
		buildPlanningDashboardViewModel({
			planningView,
			parts: data.foundation.parts,
			projectedDemandEntries: activeProjectedDemandEntries,
			today
		})
	);
</script>

<svelte:head>
	<title>{appMeta.name} | Builds</title>
</svelte:head>

<div class="page-shell page-shell--wide builds-workspace">
	<header class="page-header visually-hidden">
		<h1>Build Recommendations</h1>
	</header>

	<SectionCard
		title="Build Recommendations"
		description="Reference page for the build step in the planning chain. FG shortages become BO demand, then capacity and material timing determine when those builds can finish."
		eyebrow="Build"
	>
		<p class="page-copy">
			Use the main cockpit for the full worksheet. This page stays intentionally narrow: what must be
			built, when it is planned, and which constraints are already visible.
		</p>
	</SectionCard>

	<SectionCard
		title="Planned Build Orders"
		description="Recommended and adjusted build orders for the focused finished good."
		eyebrow="BO Schedule"
	>
		<BORecommendationTable rows={dashboard.buildOrders} />
	</SectionCard>
</div>

