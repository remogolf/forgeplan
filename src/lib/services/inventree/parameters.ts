import type { InvenTreeClient } from '$lib/services/inventree/client';
import type {
	InvenTreeParameterModelType,
	InvenTreeParameterRecord,
	InvenTreeParameterTemplateRecord
} from '$lib/types/inventree';

export interface ListParametersRawInput {
	modelType?: InvenTreeParameterModelType;
	modelIds?: number[];
	templateIds?: number[];
}

export interface ListParameterTemplatesRawInput {
	modelType?: string;
}

function dedupeByPk<TRecord extends { pk: number }>(records: TRecord[]): TRecord[] {
	const byPk = new Map<number, TRecord>();

	for (const record of records) {
		byPk.set(record.pk, record);
	}

	return [...byPk.values()];
}

export async function listParametersRaw(
	client: InvenTreeClient,
	input: ListParametersRawInput = {}
): Promise<InvenTreeParameterRecord[]> {
	const modelIds = input.modelIds?.length ? input.modelIds : [undefined];
	const templateIds = input.templateIds?.length ? input.templateIds : [undefined];
	const pages = await Promise.all(
		modelIds.flatMap((modelId) =>
			templateIds.map((templateId) =>
				client.requestAllPages<InvenTreeParameterRecord>({
					path: '/api/parameter/',
					query: {
						model_type: input.modelType,
						model_id: modelId,
						template: templateId
					}
				})
			)
		)
	);

	return dedupeByPk(pages.flat());
}

export async function listParameterTemplatesRaw(
	client: InvenTreeClient,
	input: ListParameterTemplatesRawInput = {}
): Promise<InvenTreeParameterTemplateRecord[]> {
	return client.requestAllPages<InvenTreeParameterTemplateRecord>({
		path: '/api/parameter/template/',
		query: {
			model_type: input.modelType
		}
	});
}
