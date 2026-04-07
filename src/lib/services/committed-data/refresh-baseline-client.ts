export async function refreshCommittedBaseline(): Promise<void> {
	const response = await fetch('/api/refresh-baseline', {
		method: 'POST'
	});

	if (response.ok) {
		return;
	}

	let message = 'Unable to refresh committed baseline data from InvenTree.';

	try {
		const payload = (await response.json()) as { message?: string };
		if (payload.message) {
			message = payload.message;
		}
	} catch {
		// Keep the generic message when the response body is not JSON.
	}

	throw new Error(message);
}
