import type { InvenTreeClient } from '$lib/services/inventree/client';
import type {
	InvenTreeCustomStateRecord,
	InvenTreePurchaseOrderLineRecord,
	InvenTreePurchaseOrderRecord,
	InvenTreeSalesOrderLineRecord,
	InvenTreeSalesOrderRecord,
	InvenTreeStatusClassResponse
} from '$lib/types/inventree';

export interface ListSalesOrdersRawInput {
	includeClosed?: boolean;
	partIds?: number[];
}

export interface ListSalesOrderLinesRawInput {
	partIds?: number[];
	includeClosed?: boolean;
}

export interface ListPurchaseOrdersRawInput {
	includeClosed?: boolean;
	partIds?: number[];
}

export interface ListPurchaseOrderLinesRawInput {
	partIds?: number[];
	includeClosed?: boolean;
}

export interface UpdateSalesOrderScheduleRawInput {
	inventreeId: number;
	startDate?: string | null;
	targetDate?: string | null;
}

export interface UpdatePurchaseOrderScheduleRawInput {
	inventreeId: number;
	startDate?: string | null;
	targetDate?: string | null;
}

function dedupeByPk<TRecord extends { pk: number }>(records: TRecord[]): TRecord[] {
	const byPk = new Map<number, TRecord>();

	for (const record of records) {
		byPk.set(record.pk, record);
	}

	return [...byPk.values()];
}

export async function listSalesOrdersRaw(
	client: InvenTreeClient,
	input: ListSalesOrdersRawInput = {}
): Promise<InvenTreeSalesOrderRecord[]> {
	return client.requestAllPages<InvenTreeSalesOrderRecord>({
		path: '/api/order/so/',
		query: {
			outstanding: input.includeClosed ? undefined : true
		}
	});
}

export async function listSalesOrderLinesRaw(
	client: InvenTreeClient,
	input: ListSalesOrderLinesRawInput = {}
): Promise<InvenTreeSalesOrderLineRecord[]> {
	if (!input.partIds?.length) {
		return client.requestAllPages<InvenTreeSalesOrderLineRecord>({
			path: '/api/order/so-line/',
			query: {
				order_outstanding: input.includeClosed ? undefined : true
			}
		});
	}

	const pages = await Promise.all(
		input.partIds.map((partId) =>
			client.requestAllPages<InvenTreeSalesOrderLineRecord>({
				path: '/api/order/so-line/',
				query: {
					part: partId,
					order_outstanding: input.includeClosed ? undefined : true
				}
			})
		)
	);

	return dedupeByPk(pages.flat());
}

export async function listSalesOrderStatusesRaw(
	client: InvenTreeClient
): Promise<InvenTreeCustomStateRecord[]> {
	const response = await client.request<InvenTreeStatusClassResponse>({
		method: 'GET',
		path: '/api/order/so/status/'
	});

	return Object.values(response.values).map((value) => ({
		pk: value.key,
		key: value.key,
		name: value.name,
		label: value.label,
		logical_key: value.key,
		model_name: response.status_class,
		reference_status: value.key
	}));
}

export async function listPurchaseOrdersRaw(
	client: InvenTreeClient,
	input: ListPurchaseOrdersRawInput = {}
): Promise<InvenTreePurchaseOrderRecord[]> {
	return client.requestAllPages<InvenTreePurchaseOrderRecord>({
		path: '/api/order/po/',
		query: {
			outstanding: input.includeClosed ? undefined : true
		}
	});
}

export async function listPurchaseOrderLinesRaw(
	client: InvenTreeClient,
	input: ListPurchaseOrderLinesRawInput = {}
): Promise<InvenTreePurchaseOrderLineRecord[]> {
	if (!input.partIds?.length) {
		return client.requestAllPages<InvenTreePurchaseOrderLineRecord>({
			path: '/api/order/po-line/',
			query: {
				pending: input.includeClosed ? undefined : true
			}
		});
	}

	const pages = await Promise.all(
		input.partIds.map((partId) =>
			client.requestAllPages<InvenTreePurchaseOrderLineRecord>({
				path: '/api/order/po-line/',
				query: {
					internal_part: partId,
					pending: input.includeClosed ? undefined : true
				}
			})
		)
	);

	return dedupeByPk(pages.flat());
}

export async function listPurchaseOrderStatusesRaw(
	client: InvenTreeClient
): Promise<InvenTreeCustomStateRecord[]> {
	const response = await client.request<InvenTreeStatusClassResponse>({
		method: 'GET',
		path: '/api/order/po/status/'
	});

	return Object.values(response.values).map((value) => ({
		pk: value.key,
		key: value.key,
		name: value.name,
		label: value.label,
		logical_key: value.key,
		model_name: response.status_class,
		reference_status: value.key
	}));
}

export async function updateSalesOrderScheduleRaw(
	client: InvenTreeClient,
	input: UpdateSalesOrderScheduleRawInput
): Promise<InvenTreeSalesOrderRecord> {
	return client.request<InvenTreeSalesOrderRecord>({
		method: 'PATCH',
		path: `/api/order/so/${input.inventreeId}/`,
		body: {
			start_date: input.startDate ?? null,
			target_date: input.targetDate ?? null
		}
	});
}

export async function updatePurchaseOrderScheduleRaw(
	client: InvenTreeClient,
	input: UpdatePurchaseOrderScheduleRawInput
): Promise<InvenTreePurchaseOrderRecord> {
	return client.request<InvenTreePurchaseOrderRecord>({
		method: 'PATCH',
		path: `/api/order/po/${input.inventreeId}/`,
		body: {
			start_date: input.startDate ?? null,
			target_date: input.targetDate ?? null
		}
	});
}
