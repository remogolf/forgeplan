import type { EntityId, ISODateTimeString, Quantity, SourceTrace } from '$lib/types/common';

export interface SupplierPart {
	id: EntityId;
	inventreeId: number;
	partId: EntityId;
	supplierId: EntityId;
	supplierName?: string | null;
	manufacturerPartId?: EntityId | null;
	sku: string;
	mpn?: string | null;
	description?: string | null;
	isActive: boolean;
	packaging?: string | null;
	packQuantity?: Quantity | null;
	link?: string | null;
	inStockQuantity?: Quantity | null;
	updatedAt?: ISODateTimeString | null;
	sourceTrace: SourceTrace;
}
