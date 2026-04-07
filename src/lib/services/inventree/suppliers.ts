import type { InvenTreeClient } from '$lib/services/inventree/client';
import type { InvenTreeSupplierPartRecord } from '$lib/types/inventree';

export interface ListSupplierPartsRawInput {
	partIds?: number[];
	activeOnly?: boolean;
}

function dedupeByPk<TRecord extends { pk: number }>(records: TRecord[]): TRecord[] {
	const byPk = new Map<number, TRecord>();

	for (const record of records) {
		byPk.set(record.pk, record);
	}

	return [...byPk.values()];
}

export async function listSupplierPartsRaw(
	client: InvenTreeClient,
	input: ListSupplierPartsRawInput = {}
): Promise<InvenTreeSupplierPartRecord[]> {
	if (!input.partIds?.length) {
		return client.requestAllPages<InvenTreeSupplierPartRecord>({
			path: '/api/company/part/',
			query: {
				active: input.activeOnly === false ? undefined : true
			}
		});
	}

	const pages = await Promise.all(
		input.partIds.map((partId) =>
			client.requestAllPages<InvenTreeSupplierPartRecord>({
				path: '/api/company/part/',
				query: {
					part: partId,
					active: input.activeOnly === false ? undefined : true
				}
			})
		)
	);

	return dedupeByPk(pages.flat());
}
