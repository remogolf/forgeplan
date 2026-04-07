import type { EntityId, ISODateString, Quantity, SourceTrace } from '$lib/types/common';

export interface BOMLine {
	id: EntityId;
	inventreeId?: number;
	parentPartId: EntityId;
	componentPartId: EntityId;
	quantityPer: Quantity;
	reference?: string | null;
	scrapFactor?: number | null;
	setupQuantity?: Quantity | null;
	roundingMultiple?: Quantity | null;
	allowVariants?: boolean;
	isInherited?: boolean;
	isOptional?: boolean;
	isConsumable?: boolean;
	isValidated?: boolean;
	substitutePartIds?: EntityId[];
	effectiveFrom?: ISODateString | null;
	effectiveTo?: ISODateString | null;
	sourceTrace?: SourceTrace;
}

export interface BOM {
	id: EntityId;
	inventreeId?: number;
	parentPartId: EntityId;
	revision?: string | null;
	isValidated?: boolean;
	lines: BOMLine[];
	sourceTrace?: SourceTrace;
}
