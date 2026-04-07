import { describe, expect, it } from 'vitest';
import { loadCommittedFoundation } from '$lib/services/committed-data/load-committed-foundation';
import {
	InvenTreeClientError,
	type InvenTreeClient,
	type InvenTreeRequestOptions
} from '$lib/services/inventree/client';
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

interface FixtureClientOptions {
	rejectPartFilteredSupplierParts?: boolean;
	rejectParameterTemplateReads?: boolean;
}

function createFixtureClient(
	fixture: FoundationFixture,
	clientOptions: FixtureClientOptions = {}
): InvenTreeClient {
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
			requestOptions: Omit<InvenTreeRequestOptions, 'method'>
		): Promise<TItem[]> {
			switch (requestOptions.path) {
				case '/api/order/so/':
					return fixture.salesOrders as TItem[];
				case '/api/order/so-line/':
					return fixture.salesOrderLines as TItem[];
				case '/api/order/so/status/':
					return fixture.salesOrderStatuses as TItem[];
				case '/api/build/':
					return fixture.builds as TItem[];
				case '/api/build/status/':
					return fixture.buildStatuses as TItem[];
				case '/api/order/po/':
					return fixture.purchaseOrders as TItem[];
				case '/api/order/po-line/':
					return fixture.purchaseOrderLines as TItem[];
				case '/api/order/po/status/':
					return fixture.purchaseOrderStatuses as TItem[];
				case '/api/stock/':
					return fixture.stockItems as TItem[];
				case '/api/part/':
					return fixture.parts as TItem[];
				case '/api/company/part/':
					if (
						requestOptions.query &&
						'part' in requestOptions.query &&
						requestOptions.query.part !== undefined &&
						fixture.supplierParts.length > 0 &&
						clientOptions.rejectPartFilteredSupplierParts
					) {
						throw new InvenTreeClientError('Part-filtered supplier parts rejected', {
							status: 400
						});
					}

					return fixture.supplierParts as TItem[];
				case '/api/parameter/':
					return fixture.parameters as TItem[];
				case '/api/parameter/template/':
					if (clientOptions.rejectParameterTemplateReads) {
						throw new Error('Template discovery failed');
					}
					return [];
				case '/api/bom/':
					return fixture.bomItems as TItem[];
				default:
					throw new Error(`Unhandled requestAllPages path ${requestOptions.path}`);
			}
		}
	};
}

describe('loadCommittedFoundation', () => {
	it('assembles normalized committed baseline data and a capability report', async () => {
		const fixture = fixtureJson as FoundationFixture;
		const foundation = await loadCommittedFoundation({
			client: createFixtureClient(fixture)
		});

		expect(foundation.auth.authenticated).toBe(true);
		expect(foundation.salesOrders).toHaveLength(1);
		expect(foundation.buildOrders).toHaveLength(1);
		expect(foundation.purchaseOrders).toHaveLength(1);
		expect(foundation.stockPositions).toHaveLength(2);
		expect(foundation.parts).toHaveLength(fixture.parts.length);
		expect(foundation.boms).toHaveLength(1);
		expect(foundation.supplierParts).toHaveLength(3);
		expect(foundation.leadTimes).toHaveLength(3);
		expect(
			foundation.parts.some((part) => part.type === 'finished-good')
		).toBe(true);
		expect(foundation.capabilityReport.salesOrders.endpoints).toContain('/api/order/so/');
		expect(foundation.issues.some((issue) => issue.scope === 'lead-times')).toBe(true);
	});

	it('falls back to broad supplier-part reads and records the compatibility warning', async () => {
		const fixture = fixtureJson as FoundationFixture;
		const foundation = await loadCommittedFoundation({
			client: createFixtureClient(fixture, {
				rejectPartFilteredSupplierParts: true,
				rejectParameterTemplateReads: true
			})
		});

		expect(foundation.supplierParts).toHaveLength(3);
		expect(
			foundation.issues.some((issue) =>
				issue.message.includes('Supplier-part endpoint rejected part-filtered reads')
			)
		).toBe(true);
		expect(
			foundation.capabilityReport.suppliers.ambiguousData.some((item) =>
				item.includes('Part-filtered supplier-part reads were rejected')
			)
		).toBe(true);
		expect(
			foundation.issues.some((issue) =>
				issue.message.includes('Parameter-template discovery for supplier parts failed')
			)
		).toBe(true);
	});
});
