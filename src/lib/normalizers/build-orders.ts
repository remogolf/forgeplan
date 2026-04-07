import type { BuildOrder, BuildOrderStatus } from '$lib/domain/orders/build-order';
import type { InvenTreeBuildRecord, InvenTreeCustomStateRecord } from '$lib/types/inventree';
import {
	buildEntityId,
	buildSourceTrace,
	normalizeFreeTextStatus,
	toOptionalISODate,
	type NormalizationResult
} from '$lib/normalizers/common';

function mapBuildOrderStatus(
	record: InvenTreeBuildRecord,
	statusLookup: Map<number, InvenTreeCustomStateRecord>
): BuildOrderStatus {
	if (record.external) {
		return 'external';
	}

	const label = normalizeFreeTextStatus(statusLookup.get(record.status)?.label ?? record.status_text);

	if (record.status === 10 || label.includes('pending')) {
		return 'pending';
	}

	if (record.status === 20 || label.includes('production') || label.includes('progress')) {
		return 'in-progress';
	}

	if (record.status === 25 || label.includes('hold')) {
		return 'on-hold';
	}

	if (record.status === 30 || label.includes('cancel')) {
		return 'cancelled';
	}

	if (record.status === 40 || label.includes('complete')) {
		return 'complete';
	}

	return 'unknown';
}

export function normalizeBuildOrders(
	records: InvenTreeBuildRecord[],
	statusRecords: InvenTreeCustomStateRecord[]
): NormalizationResult<BuildOrder> {
	const statusLookup = new Map(statusRecords.map((status) => [status.key, status]));

	return {
		items: records.map((record) => ({
			id: buildEntityId('build-order', record.pk),
			inventreeId: record.pk,
			orderNumber: record.reference,
			partId: buildEntityId('part', record.part),
			quantity: record.quantity,
			completedQuantity: record.completed,
			remainingQuantity: Math.max(record.quantity - record.completed, 0),
			plannedStartDate: toOptionalISODate(record.start_date),
			plannedFinishDate: toOptionalISODate(record.target_date),
			completedAt: toOptionalISODate(record.completion_date),
			status: mapBuildOrderStatus(record, statusLookup),
			statusCode: record.status,
			statusLabel: record.status_text,
			salesOrderId: record.sales_order ? buildEntityId('sales-order', record.sales_order) : null,
			isExternal: record.external,
			isOverdue: record.overdue ?? null,
			sourceLayer: 'committed-plan',
			sourceTrace: buildSourceTrace('build-order', record.pk, '/api/build/')
		})),
		issues: []
	};
}
