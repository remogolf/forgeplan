import { dev } from '$app/environment';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { loadCommittedFoundation } from '$lib/services/committed-data/load-committed-foundation';

export const load = (async () => {
	if (!dev) {
		throw error(404);
	}

	const foundation = await loadCommittedFoundation();

	return {
		generatedAt: foundation.generatedAt,
		auth: foundation.auth,
		counts: {
			salesOrders: foundation.salesOrders.length,
			buildOrders: foundation.buildOrders.length,
			purchaseOrders: foundation.purchaseOrders.length,
			stockPositions: foundation.stockPositions.length,
			parts: foundation.parts.length,
			boms: foundation.boms.length,
			supplierParts: foundation.supplierParts.length,
			leadTimes: foundation.leadTimes.length,
			issues: foundation.issues.length
		},
		report: foundation.capabilityReport
	};
}) satisfies PageServerLoad;
