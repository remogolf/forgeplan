import type {
	PurchaseOrder,
	PurchaseOrderLine,
	PurchaseOrderStatus
} from '$lib/domain/orders/purchase-order';
import type {
	InvenTreeCustomStateRecord,
	InvenTreePurchaseOrderLineRecord,
	InvenTreePurchaseOrderRecord
} from '$lib/types/inventree';
import {
	buildEntityId,
	buildIssue,
	buildSourceTrace,
	groupByKey,
	normalizeFreeTextStatus,
	toOptionalISODate,
	type NormalizationIssue,
	type NormalizationResult
} from '$lib/normalizers/common';

function mapPurchaseOrderStatus(
	record: InvenTreePurchaseOrderRecord,
	statusLookup: Map<number, InvenTreeCustomStateRecord>
): PurchaseOrderStatus {
	const label = normalizeFreeTextStatus(statusLookup.get(record.status)?.label ?? record.status_text);

	if (label.includes('cancel')) {
		return 'cancelled';
	}

	if (label.includes('hold')) {
		return 'on-hold';
	}

	if (label.includes('receive') || label.includes('complete')) {
		return 'received';
	}

	if (label.includes('confirm')) {
		return 'confirmed';
	}

	if (label.includes('place') || label.includes('issue')) {
		return 'placed';
	}

	if (label.includes('draft')) {
		return 'draft';
	}

	if (label.includes('pending')) {
		return 'pending';
	}

	return 'unknown';
}

function normalizePurchaseOrderLine(
	record: InvenTreePurchaseOrderLineRecord
): { line?: PurchaseOrderLine; issue?: NormalizationIssue } {
	if (!record.internal_part) {
		return {
			issue: buildIssue(
				'purchase-orders',
				'purchase-order-line',
				record.pk,
				'Purchase order line is missing an internal part reference.',
				'error'
			)
		};
	}

	return {
		line: {
			id: buildEntityId('purchase-order-line', record.pk),
			inventreeId: record.pk,
			partId: buildEntityId('part', record.internal_part),
			quantity: record.quantity,
			internalPartId: buildEntityId('part', record.internal_part),
			supplierPartId: record.part ? buildEntityId('supplier-part', record.part) : null,
			receivedQuantity: record.received,
			outstandingQuantity: Math.max(record.quantity - record.received, 0),
			destinationLocationId: record.destination
				? buildEntityId('stock-location', record.destination)
				: null,
			buildOrderId: record.build_order ? buildEntityId('build-order', record.build_order) : null,
			reference: record.reference ?? null,
			requiredReceiptDate: toOptionalISODate(record.target_date),
			sourceTrace: buildSourceTrace('purchase-order-line', record.pk, '/api/order/po-line/')
		}
	};
}

export function normalizePurchaseOrders(
	orderRecords: InvenTreePurchaseOrderRecord[],
	lineRecords: InvenTreePurchaseOrderLineRecord[],
	statusRecords: InvenTreeCustomStateRecord[]
): NormalizationResult<PurchaseOrder> {
	const statusLookup = new Map(statusRecords.map((status) => [status.key, status]));
	const linesByOrder = groupByKey(lineRecords, (line) => line.order);
	const issues: NormalizationIssue[] = [];

	return {
		items: orderRecords.map((record) => {
			const normalizedLines: PurchaseOrderLine[] = [];

			for (const lineRecord of linesByOrder.get(record.pk) ?? []) {
				const normalizedLine = normalizePurchaseOrderLine(lineRecord);

				if (normalizedLine.line) {
					normalizedLines.push(normalizedLine.line);
				}

				if (normalizedLine.issue) {
					issues.push(normalizedLine.issue);
				}
			}

			return {
				id: buildEntityId('purchase-order', record.pk),
				inventreeId: record.pk,
				orderNumber: record.reference,
				supplierId: record.supplier ? buildEntityId('company', record.supplier) : buildEntityId('company', 0),
				supplierName: record.supplier_name ?? null,
				status: mapPurchaseOrderStatus(record, statusLookup),
				statusCode: record.status,
				statusLabel: record.status_text,
				creationDate: toOptionalISODate(record.creation_date),
				targetDate: toOptionalISODate(record.target_date),
				completeDate: toOptionalISODate(record.complete_date),
				isOverdue: record.overdue ?? null,
				destinationLocationId: record.destination
					? buildEntityId('stock-location', record.destination)
					: null,
				lines: normalizedLines,
				sourceLayer: 'committed-plan',
				sourceTrace: buildSourceTrace('purchase-order', record.pk, '/api/order/po/')
			} satisfies PurchaseOrder;
		}),
		issues
	};
}
