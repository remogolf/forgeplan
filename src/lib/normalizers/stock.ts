import type { StockPosition } from '$lib/domain/inventory/stock';
import type { InvenTreeStockItemRecord } from '$lib/types/inventree';
import {
	buildEntityId,
	buildSourceTrace,
	toOptionalISODate,
	type NormalizationResult
} from '$lib/normalizers/common';

export interface NormalizeStockItemsOptions {
	snapshotDate: string;
}

export function normalizeStockItems(
	records: InvenTreeStockItemRecord[],
	options: NormalizeStockItemsOptions
): NormalizationResult<StockPosition> {
	return {
		items: records.map((record) => {
			const allocated = record.allocated ?? 0;
			const quantityAvailable = Math.max(record.quantity - allocated, 0);

			return {
				id: buildEntityId('stock-position', record.pk),
				inventreeId: record.pk,
				partId: buildEntityId('part', record.part),
				locationId: record.location ? buildEntityId('stock-location', record.location) : null,
				quantityOnHand: record.quantity,
				quantityAllocated: allocated,
				quantityAvailable,
				asOfDate:
					toOptionalISODate(record.stocktake_date) ??
					toOptionalISODate(record.updated) ??
					(options.snapshotDate.slice(0, 10) as StockPosition['asOfDate']),
				statusCode: record.status ?? null,
				statusLabel: record.status_text ?? null,
				supplierPartId: record.supplier_part ? buildEntityId('supplier-part', record.supplier_part) : null,
				purchaseOrderId: record.purchase_order
					? buildEntityId('purchase-order', record.purchase_order)
					: null,
				salesOrderId: record.sales_order ? buildEntityId('sales-order', record.sales_order) : null,
				buildOrderId: record.build ? buildEntityId('build-order', record.build) : null,
				batchCode: record.batch ?? null,
				serialNumber: record.serial ?? null,
				isInStock: record.in_stock,
				locationPath: record.location_detail?.pathstring
					? record.location_detail.pathstring.split('/').filter(Boolean)
					: undefined,
				sourceLayer: 'committed-plan',
				sourceTrace: buildSourceTrace('stock-item', record.pk, '/api/stock/')
			} satisfies StockPosition;
		}),
		issues: []
	};
}
