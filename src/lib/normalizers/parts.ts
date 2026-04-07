import type { Part, PartType, ProcurementType } from '$lib/domain/inventory/part';
import type { InvenTreePartRecord } from '$lib/types/inventree';
import { buildEntityId, buildSourceTrace, type NormalizationResult } from '$lib/normalizers/common';

function derivePartType(record: InvenTreePartRecord): PartType {
	if (record.assembly && record.salable) {
		return 'finished-good';
	}

	if (record.assembly) {
		return 'subassembly';
	}

	if (record.component) {
		return 'component';
	}

	return 'consumable';
}

function deriveProcurementType(record: InvenTreePartRecord): ProcurementType {
	if (record.assembly && record.purchaseable) {
		return 'both';
	}

	if (record.assembly) {
		return 'manufacture';
	}

	return 'purchase';
}

export function normalizeParts(records: InvenTreePartRecord[]): NormalizationResult<Part> {
	return {
		items: records.map((record) => ({
			id: buildEntityId('part', record.pk),
			inventreeId: record.pk,
			sku: record.IPN?.trim() || `PART-${record.pk}`,
			name: record.name,
			description: record.description ?? null,
			type: derivePartType(record),
			procurementType: deriveProcurementType(record),
			defaultUom: record.units?.trim() || 'ea',
			revision: record.revision ?? null,
			isActive: record.active,
			isAssembly: record.assembly ?? false,
			isComponent: record.component ?? false,
			isSalable: record.salable ?? false,
			isTrackable: record.trackable ?? false,
			defaultLocationId: record.default_location
				? buildEntityId('stock-location', record.default_location)
				: null,
			defaultSupplierPartId: record.default_supplier
				? buildEntityId('supplier-part', record.default_supplier)
				: null,
			minimumStock:
				typeof record.minimum_stock === 'number' ? String(record.minimum_stock) : null,
			sourceTrace: buildSourceTrace('part', record.pk, '/api/part/')
		})),
		issues: []
	};
}
