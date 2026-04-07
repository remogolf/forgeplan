import type { InvenTreeClient } from '$lib/services/inventree/client';
import type {
	InvenTreeBuildRecord,
	InvenTreeCustomStateRecord,
	InvenTreeStatusClassResponse
} from '$lib/types/inventree';

export interface ListBuildOrdersRawInput {
	partIds?: number[];
	includeCompleted?: boolean;
}

function dedupeByPk<TRecord extends { pk: number }>(records: TRecord[]): TRecord[] {
	const byPk = new Map<number, TRecord>();

	for (const record of records) {
		byPk.set(record.pk, record);
	}

	return [...byPk.values()];
}

export async function listBuildOrdersRaw(
	client: InvenTreeClient,
	input: ListBuildOrdersRawInput = {}
): Promise<InvenTreeBuildRecord[]> {
	if (!input.partIds?.length) {
		return client.requestAllPages<InvenTreeBuildRecord>({
			path: '/api/build/',
			query: {
				outstanding: input.includeCompleted ? undefined : true
			}
		});
	}

	const pages = await Promise.all(
		input.partIds.map((partId) =>
			client.requestAllPages<InvenTreeBuildRecord>({
				path: '/api/build/',
				query: {
					part: partId,
					outstanding: input.includeCompleted ? undefined : true
				}
			})
		)
	);

	return dedupeByPk(pages.flat());
}

export async function listBuildStatusesRaw(
	client: InvenTreeClient
): Promise<InvenTreeCustomStateRecord[]> {
	const response = await client.request<InvenTreeStatusClassResponse>({
		method: 'GET',
		path: '/api/build/status/'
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
