import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load = (async ({ url }) => {
	const target = new URL('/cockpit', url);

	for (const [key, value] of url.searchParams.entries()) {
		target.searchParams.set(key, value);
	}

	target.hash = 'demand';

	throw redirect(307, target.toString());
}) satisfies PageServerLoad;
