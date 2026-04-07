import type { InvenTreeClient } from '$lib/services/inventree/client';
import type { InvenTreeBomItemRecord } from '$lib/types/inventree';

export interface ListBomItemsRawInput {
	parentPartIds?: number[];
}

function dedupeByPk<TRecord extends { pk: number }>(records: TRecord[]): TRecord[] {
	const byPk = new Map<number, TRecord>();

	for (const record of records) {
		byPk.set(record.pk, record);
	}

	return [...byPk.values()];
}

export async function listBomItemsRaw(
	client: InvenTreeClient,
	input: ListBomItemsRawInput = {}
): Promise<InvenTreeBomItemRecord[]> {
	if (!input.parentPartIds?.length) {
		return client.requestAllPages<InvenTreeBomItemRecord>({
			path: '/api/bom/'
		});
	}

	const pages = await Promise.all(
		input.parentPartIds.map((parentPartId) =>
			client.requestAllPages<InvenTreeBomItemRecord>({
				path: '/api/bom/',
				query: {
					part: parentPartId
				}
			})
		)
	);

	return dedupeByPk(pages.flat());
}
