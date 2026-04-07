import { describe, expect, it } from 'vitest';
import type {
	InvenTreeCustomStateRecord,
	InvenTreeSalesOrderLineRecord,
	InvenTreeSalesOrderRecord
} from '$lib/types/inventree';
import { normalizeSalesOrders } from '$lib/normalizers/sales-orders';
import fixtureJson from '../../fixtures/inventree/committed-foundation.json';

interface SalesOrderFixture {
	salesOrders: InvenTreeSalesOrderRecord[];
	salesOrderLines: InvenTreeSalesOrderLineRecord[];
	salesOrderStatuses: InvenTreeCustomStateRecord[];
}

describe('normalizeSalesOrders', () => {
	it('uses order target date as a fallback and calculates remaining quantity', () => {
		const fixture = fixtureJson as SalesOrderFixture;
		const result = normalizeSalesOrders(
			fixture.salesOrders,
			fixture.salesOrderLines,
			fixture.salesOrderStatuses
		);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].status).toBe('open');
		expect(result.items[0].lines[0].dueDate).toBe('2026-04-10');
		expect(result.items[0].lines[0].remainingQuantity).toBe(9);
		expect(result.issues).toHaveLength(0);
	});
});
