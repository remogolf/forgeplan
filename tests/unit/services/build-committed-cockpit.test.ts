import { describe, expect, it } from 'vitest';
import { buildCommittedCockpitView } from '$lib/services/committed-data/build-committed-cockpit';
import { loadCommittedFoundation } from '$lib/services/committed-data/load-committed-foundation';
import type { InvenTreeClient, InvenTreeRequestOptions } from '$lib/services/inventree/client';
import fixtureJson from '../../fixtures/inventree/committed-foundation.json';

interface FoundationFixture {
	salesOrders: unknown[];
	salesOrderLines: unknown[];
	salesOrderStatuses: unknown[];
	builds: unknown[];
	buildStatuses: unknown[];
	purchaseOrders: unknown[];
	purchaseOrderLines: unknown[];
	purchaseOrderStatuses: unknown[];
	stockItems: unknown[];
	parts: Array<{ pk: number }>;
	bomItems: unknown[];
	supplierParts: unknown[];
	parameters: unknown[];
}

function createFixtureClient(fixture: FoundationFixture): InvenTreeClient {
	return {
		config: {
			baseUrl: 'https://inventree.example',
			apiToken: 'token',
			timeoutMs: 1000
		},
		async request<TResponse>(options: InvenTreeRequestOptions): Promise<TResponse> {
			if (options.path === '/api/user/me/') {
				return { username: 'fixture-user' } as TResponse;
			}

			if (options.path === '/api/order/so/status/') {
				return {
					status_class: 'SalesOrderStatus',
					values: {
						OPEN: {
							key: 20,
							name: 'OPEN',
							label: 'Open'
						}
					}
				} as TResponse;
			}

			if (options.path === '/api/build/status/') {
				return {
					status_class: 'BuildStatus',
					values: {
						PRODUCTION: {
							key: 20,
							name: 'PRODUCTION',
							label: 'Production'
						}
					}
				} as TResponse;
			}

			if (options.path === '/api/order/po/status/') {
				return {
					status_class: 'PurchaseOrderStatus',
					values: {
						PLACED: {
							key: 30,
							name: 'PLACED',
							label: 'Placed'
						}
					}
				} as TResponse;
			}

			if (options.path.startsWith('/api/part/')) {
				const partId = Number(options.path.replace('/api/part/', '').replace('/', ''));
				const part = fixture.parts.find((candidate) => candidate.pk === partId);

				if (!part) {
					throw new Error(`Missing fixture part ${partId}`);
				}

				return part as TResponse;
			}

			throw new Error(`Unhandled request path ${options.path}`);
		},
		async requestAllPages<TItem>(
			options: Omit<InvenTreeRequestOptions, 'method'>
		): Promise<TItem[]> {
			switch (options.path) {
				case '/api/order/so/':
					return fixture.salesOrders as TItem[];
				case '/api/order/so-line/':
					return fixture.salesOrderLines as TItem[];
				case '/api/build/':
					return fixture.builds as TItem[];
				case '/api/order/po/':
					return fixture.purchaseOrders as TItem[];
				case '/api/order/po-line/':
					return fixture.purchaseOrderLines as TItem[];
				case '/api/stock/':
					return fixture.stockItems as TItem[];
				case '/api/part/':
					return fixture.parts as TItem[];
				case '/api/company/part/':
					return fixture.supplierParts as TItem[];
				case '/api/parameter/':
					return fixture.parameters as TItem[];
				case '/api/parameter/template/':
					return [];
				case '/api/bom/':
					return fixture.bomItems as TItem[];
				default:
					throw new Error(`Unhandled requestAllPages path ${options.path}`);
			}
		}
	};
}

describe('buildCommittedCockpitView', () => {
	it('derives focused committed cockpit data for a finished good', async () => {
		const fixture = fixtureJson as FoundationFixture;
		const foundation = await loadCommittedFoundation({
			client: createFixtureClient(fixture)
		});

		const cockpit = buildCommittedCockpitView(foundation);

		expect(cockpit.focusPart?.sku).toBe('FG-100');
		expect(cockpit.demandBuckets).toHaveLength(1);
		expect(cockpit.fgSnapshot?.quantityAvailable).toBe(2);
		expect(cockpit.buildOrders).toHaveLength(1);
		expect(cockpit.componentCoverage).toHaveLength(1);
		expect(cockpit.componentCoverage[0]?.bestLeadTimeDays).toBe(14);
		expect(cockpit.componentCoverage[0]?.hasAmbiguousLeadTime).toBe(true);
		expect(cockpit.salesCommitments).toHaveLength(1);
		expect(cockpit.timelineEvents.length).toBeGreaterThan(0);
	});
});
