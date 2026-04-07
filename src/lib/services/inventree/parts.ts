import type { InvenTreeClient } from '$lib/services/inventree/client';
import type { InvenTreePartRecord } from '$lib/types/inventree';

export interface ListPartsRawInput {
	partIds?: number[];
	assembly?: boolean;
	saleable?: boolean;
	includeInactive?: boolean;
}

export async function listPartsRaw(
	client: InvenTreeClient,
	input: ListPartsRawInput = {}
): Promise<InvenTreePartRecord[]> {
	if (!input.partIds?.length) {
		return client.requestAllPages<InvenTreePartRecord>({
			path: '/api/part/',
			query: {
				active: input.includeInactive ? undefined : true,
				assembly: input.assembly,
				salable: input.saleable
			}
		});
	}

	const parts = await Promise.all(
		input.partIds.map((partId) =>
			client.request<InvenTreePartRecord>({
				method: 'GET',
				path: `/api/part/${partId}/`
			})
		)
	);

	return input.includeInactive ? parts : parts.filter((part) => part.active);
}
