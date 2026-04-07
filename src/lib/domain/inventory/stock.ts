import type {
	EntityId,
	ISODateString,
	PlanningLayer,
	Quantity,
	SourceTrace
} from '$lib/types/common';

export interface StockPosition {
	id: EntityId;
	inventreeId?: number;
	partId: EntityId;
	locationId?: EntityId | null;
	quantityOnHand: Quantity;
	quantityAllocated: Quantity;
	quantityAvailable: Quantity;
	asOfDate: ISODateString;
	statusCode?: number | null;
	statusLabel?: string | null;
	supplierPartId?: EntityId | null;
	purchaseOrderId?: EntityId | null;
	salesOrderId?: EntityId | null;
	buildOrderId?: EntityId | null;
	batchCode?: string | null;
	serialNumber?: string | null;
	isInStock?: boolean;
	locationPath?: string[];
	sourceLayer: Extract<PlanningLayer, 'historical-actuals' | 'committed-plan'>;
	sourceTrace?: SourceTrace;
}
