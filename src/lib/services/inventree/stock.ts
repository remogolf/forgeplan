import type { InvenTreeClient } from '$lib/services/inventree/client';
import type { InvenTreeStockItemRecord } from '$lib/types/inventree';

export interface ListStockItemsRawInput {
	partIds?: number[];
	includeConsumed?: boolean;
}

function dedupeByPk<TRecord extends { pk: number }>(records: TRecord[]): TRecord[] {
	const byPk = new Map<number, TRecord>();

	for (const record of records) {
		byPk.set(record.pk, record);
	}

	return [...byPk.values()];
}

export async function listStockItemsRaw(
	client: InvenTreeClient,
	input: ListStockItemsRawInput = {}
): Promise<InvenTreeStockItemRecord[]> {
	if (!input.partIds?.length) {
		return client.requestAllPages<InvenTreeStockItemRecord>({
			path: '/api/stock/',
			query: {
				in_stock: input.includeConsumed ? undefined : true
			}
		});
	}

	const pages = await Promise.all(
		input.partIds.map((partId) =>
			client.requestAllPages<InvenTreeStockItemRecord>({
				path: '/api/stock/',
				query: {
					part: partId,
					in_stock: input.includeConsumed ? undefined : true
				}
			})
		)
	);

	return dedupeByPk(pages.flat());
}
