import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInvenTreeClient } from '$lib/services/inventree/client';

describe('createInvenTreeClient', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('follows paginated next links and merges results', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				new Response(
					JSON.stringify({
						count: 2,
						next: 'https://inventree.example/api/order/so/?page=2',
						previous: null,
						results: [{ pk: 1 }]
					}),
					{ status: 200, headers: { 'content-type': 'application/json' } }
				)
			)
			.mockResolvedValueOnce(
				new Response(
					JSON.stringify({
						count: 2,
						next: null,
						previous: 'https://inventree.example/api/order/so/?page=1',
						results: [{ pk: 2 }]
					}),
					{ status: 200, headers: { 'content-type': 'application/json' } }
				)
			);

		vi.stubGlobal('fetch', fetchMock);

		const client = createInvenTreeClient({
			baseUrl: 'https://inventree.example',
			apiToken: 'token',
			timeoutMs: 1000
		});

		const items = await client.requestAllPages<{ pk: number }>({
			path: '/api/order/so/'
		});

		expect(items).toEqual([{ pk: 1 }, { pk: 2 }]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(fetchMock.mock.calls[0]?.[0]).toBe('https://inventree.example/api/order/so/');
		expect(fetchMock.mock.calls[1]?.[0]).toBe('https://inventree.example/api/order/so/?page=2');
	});
});
