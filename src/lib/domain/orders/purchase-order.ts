import type { EntityId, ISODateString, PlanningLayer, Quantity, SourceTrace } from '$lib/types/common';

export type PurchaseOrderStatus =
	| 'draft'
	| 'pending'
	| 'placed'
	| 'confirmed'
	| 'on-hold'
	| 'received'
	| 'cancelled'
	| 'unknown';

export interface PurchaseOrderLine {
	id: EntityId;
	inventreeId?: number;
	partId: EntityId;
	quantity: Quantity;
	internalPartId?: EntityId | null;
	supplierPartId?: EntityId | null;
	receivedQuantity?: Quantity;
	outstandingQuantity?: Quantity;
	destinationLocationId?: EntityId | null;
	buildOrderId?: EntityId | null;
	reference?: string | null;
	requiredReceiptDate?: ISODateString | null;
	sourceTrace?: SourceTrace;
}

export interface PurchaseOrder {
	id: EntityId;
	inventreeId?: number;
	orderNumber: string;
	supplierId: EntityId;
	supplierName?: string | null;
	status: PurchaseOrderStatus;
	statusCode?: number | null;
	statusLabel?: string | null;
	creationDate?: ISODateString | null;
	targetDate?: ISODateString | null;
	completeDate?: ISODateString | null;
	isOverdue?: boolean | null;
	destinationLocationId?: EntityId | null;
	lines: PurchaseOrderLine[];
	promisedDate?: ISODateString | null;
	sourceLayer: Extract<PlanningLayer, 'historical-actuals' | 'committed-plan' | 'scenario-plan'>;
	sourceTrace?: SourceTrace;
}
