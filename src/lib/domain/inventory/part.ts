import type { DecimalString, EntityId, SourceTrace } from '$lib/types/common';

export type PartType = 'finished-good' | 'subassembly' | 'component' | 'consumable';
export type ProcurementType = 'manufacture' | 'purchase' | 'both';

export interface Part {
	id: EntityId;
	inventreeId?: number;
	sku: string;
	name: string;
	description?: string | null;
	type: PartType;
	procurementType: ProcurementType;
	defaultUom: string;
	revision?: string | null;
	isActive?: boolean;
	isAssembly?: boolean;
	isComponent?: boolean;
	isSalable?: boolean;
	isTrackable?: boolean;
	defaultLocationId?: EntityId | null;
	defaultSupplierPartId?: EntityId | null;
	minimumStock?: DecimalString | null;
	defaultSupplierId?: EntityId | null;
	leadTimeDays?: number | null;
	sourceTrace?: SourceTrace;
}
