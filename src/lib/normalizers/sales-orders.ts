import type { SalesOrder, SalesOrderLine, SalesOrderStatus } from '$lib/domain/orders/sales-order';
import type {
	InvenTreeCustomStateRecord,
	InvenTreeSalesOrderLineRecord,
	InvenTreeSalesOrderRecord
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

function mapSalesOrderStatus(
	record: InvenTreeSalesOrderRecord,
	statusLookup: Map<number, InvenTreeCustomStateRecord>
): SalesOrderStatus {
	const label = normalizeFreeTextStatus(statusLookup.get(record.status)?.label ?? record.status_text);

	if (label.includes('cancel')) {
		return 'cancelled';
	}

	if (label.includes('hold')) {
		return 'on-hold';
	}

	if (label.includes('alloc')) {
		return 'allocated';
	}

	if (label.includes('complete') || label.includes('fulfilled') || label.includes('shipped')) {
		return 'fulfilled';
	}

	if (label.includes('draft') || label.includes('quote')) {
		return 'draft';
	}

	if (label.includes('pending')) {
		return 'pending';
	}

	if (label) {
		return 'open';
	}

	return 'unknown';
}

function normalizeSalesOrderLine(
	record: InvenTreeSalesOrderLineRecord,
	order: InvenTreeSalesOrderRecord | undefined
): { line?: SalesOrderLine; issue?: NormalizationIssue } {
	if (!record.part) {
		return {
			issue: buildIssue(
				'sales-orders',
				'sales-order-line',
				record.pk,
				'Sales order line is missing a part reference.',
				'error'
			)
		};
	}

	const dueDate = toOptionalISODate(record.target_date) ?? toOptionalISODate(order?.target_date);

	if (!dueDate) {
		return {
			issue: buildIssue(
				'sales-orders',
				'sales-order-line',
				record.pk,
				'Sales order line is missing both line-level and order-level due dates.',
				'error'
			)
		};
	}

	const remainingQuantity = Math.max(record.quantity - record.shipped, 0);

	return {
		line: {
			id: buildEntityId('sales-order-line', record.pk),
			inventreeId: record.pk,
			orderId: buildEntityId('sales-order', record.order),
			partId: buildEntityId('part', record.part),
			quantity: record.quantity,
			dueDate,
			allocatedQuantity: record.allocated,
			shippedQuantity: record.shipped,
			remainingQuantity,
			reference: record.reference ?? null,
			overdue: record.overdue ?? null,
			sourceTrace: buildSourceTrace('sales-order-line', record.pk, '/api/order/so-line/')
		}
	};
}

export function normalizeSalesOrders(
	orderRecords: InvenTreeSalesOrderRecord[],
	lineRecords: InvenTreeSalesOrderLineRecord[],
	statusRecords: InvenTreeCustomStateRecord[]
): NormalizationResult<SalesOrder> {
	const statusLookup = new Map(statusRecords.map((status) => [status.key, status]));
	const ordersByPk = new Map(orderRecords.map((order) => [order.pk, order]));
	const linesByOrder = groupByKey(lineRecords, (line) => line.order);
	const issues: NormalizationIssue[] = [];

	const items = orderRecords.map((order) => {
		const normalizedLines: SalesOrderLine[] = [];

		for (const lineRecord of linesByOrder.get(order.pk) ?? []) {
			const normalizedLine = normalizeSalesOrderLine(lineRecord, order);

			if (normalizedLine.line) {
				normalizedLines.push(normalizedLine.line);
			}

			if (normalizedLine.issue) {
				issues.push(normalizedLine.issue);
			}
		}

		return {
			id: buildEntityId('sales-order', order.pk),
			inventreeId: order.pk,
			orderNumber: order.reference,
			customerId: order.customer ? buildEntityId('company', order.customer) : null,
			customerName: order.customer_detail?.name ?? null,
			status: mapSalesOrderStatus(order, statusLookup),
			statusCode: order.status,
			statusLabel: order.status_text,
			creationDate: toOptionalISODate(order.creation_date),
			startDate: toOptionalISODate(order.start_date),
			targetDate: toOptionalISODate(order.target_date),
			shipmentDate: toOptionalISODate(order.shipment_date),
			projectCode: order.project_code ? String(order.project_code) : null,
			isOverdue: order.overdue ?? null,
			lines: normalizedLines,
			sourceLayer: 'committed-plan' as const,
			sourceTrace: buildSourceTrace('sales-order', order.pk, '/api/order/so/')
		} satisfies SalesOrder;
	});

	for (const lineRecord of lineRecords) {
		if (!ordersByPk.has(lineRecord.order)) {
			issues.push(
				buildIssue(
					'sales-orders',
					'sales-order-line',
					lineRecord.pk,
					`Sales order line references missing order ${lineRecord.order}.`,
					'error'
				)
			);
		}
	}

	return {
		items,
		issues
	};
}
