import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type { InvenTreeSupplierPartRecord } from '$lib/types/inventree';
import { buildEntityId, buildSourceTrace, type NormalizationResult } from '$lib/normalizers/common';

export function normalizeSupplierParts(
	records: InvenTreeSupplierPartRecord[]
): NormalizationResult<SupplierPart> {
	return {
		items: records.map((record) => ({
			id: buildEntityId('supplier-part', record.pk),
			inventreeId: record.pk,
			partId: buildEntityId('part', record.part),
			supplierId: buildEntityId('company', record.supplier),
			supplierName: record.supplier_detail?.name ?? null,
			manufacturerPartId: record.manufacturer_part
				? buildEntityId('manufacturer-part', record.manufacturer_part)
				: null,
			sku: record.SKU,
			mpn: record.MPN ?? null,
			description: record.description ?? null,
			isActive: record.active,
			packaging: record.packaging ?? null,
			packQuantity: record.pack_quantity_native ?? null,
			link: record.link ?? null,
			inStockQuantity: record.in_stock ?? null,
			updatedAt: record.updated ?? null,
			sourceTrace: buildSourceTrace('supplier-part', record.pk, '/api/company/part/')
		})),
		issues: []
	};
}
