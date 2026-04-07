<script lang="ts">
	import { getContext } from 'svelte';
	import SectionCard from '$lib/components/common/SectionCard.svelte';
	import PORecommendationTable from '$lib/components/po/PORecommendationTable.svelte';
	import { appMeta } from '$lib/config/app-config';
	import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
	import { buildPlanningDashboardViewModel } from '$lib/planning/viewmodels/dashboard';
	import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';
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
	<title>{appMeta.name} | Purchasing</title>
</svelte:head>

<div class="page-shell page-shell--wide purchasing-workspace">
	<header class="page-header visually-hidden">
		<h1>Purchase Recommendations</h1>
	</header>

	<SectionCard
		title="Purchase Recommendations"
		description="Reference page for the buy step in the planning chain. Component shortages become PO demand, then lead time determines whether material supports the build plan on time."
		eyebrow="Buy"
	>
		<p class="page-copy">
			Use the main cockpit for the full worksheet. This page stays intentionally narrow: what must be
			bought, when it should be ordered, and which receipts are already too late.
		</p>
	</SectionCard>

	<SectionCard
		title="Planned Purchase Orders"
		description="Recommended purchase orders for the focused finished good and its BOM slice."
		eyebrow="PO Schedule"
	>
		<PORecommendationTable rows={dashboard.purchaseRecommendations} />
	</SectionCard>
</div>

