import { env } from '$env/dynamic/private';
import type { InvenTreeConnectionConfig } from '$lib/types/api';

const DEFAULT_TIMEOUT_MS = 15_000;

function trimTrailingSlash(value: string): string {
	return value.endsWith('/') ? value.slice(0, -1) : value;
}

export function loadInvenTreeConnectionConfig(): InvenTreeConnectionConfig {
	const baseUrl = env.INVENTREE_BASE_URL?.trim();
	const apiToken = env.INVENTREE_API_TOKEN?.trim();

	if (!baseUrl) {
		throw new Error('Missing INVENTREE_BASE_URL environment variable.');
	}

	if (!apiToken) {
		throw new Error('Missing INVENTREE_API_TOKEN environment variable.');
	}

	return {
		baseUrl: trimTrailingSlash(baseUrl),
		apiToken,
		timeoutMs: DEFAULT_TIMEOUT_MS
	};
}
