import type { InvenTreeClient } from '$lib/services/inventree/client';
import type { InvenTreeUserMeRecord } from '$lib/types/inventree';

export interface InvenTreeAuthState {
	baseUrl: string;
	tokenConfigured: boolean;
	authenticated: boolean;
	lastValidatedAt?: string | null;
	userName?: string | null;
}

export function buildInvenTreeAuthHeaders(apiToken: string): Record<string, string> {
	return {
		Authorization: `Token ${apiToken}`
	};
}

export async function validateInvenTreeConnection(
	client: InvenTreeClient
): Promise<InvenTreeAuthState> {
	const me = await client.request<InvenTreeUserMeRecord>({
		method: 'GET',
		path: '/api/user/me/'
	});

	return {
		baseUrl: client.config.baseUrl,
		tokenConfigured: Boolean(client.config.apiToken),
		authenticated: true,
		lastValidatedAt: new Date().toISOString(),
		userName: me.username
	};
}
