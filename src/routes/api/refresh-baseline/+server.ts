import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadCommittedSnapshot } from '$lib/services/committed-data/load-committed-snapshot';

export const POST = (async () => {
	const snapshot = await loadCommittedSnapshot({ forceRefresh: true });

	return json({
		syncStatus: snapshot.syncStatus
	});
}) satisfies RequestHandler;
