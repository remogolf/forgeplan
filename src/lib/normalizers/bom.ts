import type { BOM, BOMLine } from '$lib/domain/inventory/bom';
import type { InvenTreeBomItemRecord } from '$lib/types/inventree';
import {
	buildEntityId,
	buildSourceTrace,
	groupByKey,
	type NormalizationResult
} from '$lib/normalizers/common';

export function normalizeBomLines(records: InvenTreeBomItemRecord[]): NormalizationResult<BOMLine> {
	return {
		items: records.map((record) => ({
			id: buildEntityId('bom-line', record.pk),
			inventreeId: record.pk,
			parentPartId: buildEntityId('part', record.part),
			componentPartId: buildEntityId('part', record.sub_part),
			quantityPer: record.quantity,
			reference: record.reference ?? null,
			scrapFactor: record.attrition ?? null,
			setupQuantity: record.setup_quantity ?? null,
			roundingMultiple: record.rounding_multiple ?? null,
			allowVariants: record.allow_variants ?? false,
			isInherited: record.inherited ?? false,
			isOptional: record.optional ?? false,
			isConsumable: record.consumable ?? false,
			isValidated: record.validated ?? false,
			substitutePartIds:
				record.substitutes?.map((substituteId) => buildEntityId('part', substituteId)) ?? [],
			sourceTrace: buildSourceTrace('bom-item', record.pk, '/api/bom/')
		})),
		issues: []
	};
}

export function normalizeBoms(lines: BOMLine[]): BOM[] {
	const grouped = groupByKey(lines, (line) => line.parentPartId);

	return [...grouped.entries()].map(([parentPartId, groupedLines]) => ({
		id: `${parentPartId}:bom`,
		parentPartId,
		lines: groupedLines,
		isValidated: groupedLines.every((line) => line.isValidated ?? false),
		sourceTrace: groupedLines[0]?.sourceTrace
	}));
}
