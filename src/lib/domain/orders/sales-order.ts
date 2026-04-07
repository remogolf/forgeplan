import type { EntityId, ISODateString, PlanningLayer, Quantity, SourceTrace } from '$lib/types/common';

export type SalesOrderStatus =
	| 'draft'
	| 'pending'
	| 'open'
	| 'allocated'
	| 'on-hold'
	| 'fulfilled'
	| 'cancelled'
	| 'unknown';

export interface SalesOrderLine {
	id: EntityId;
	inventreeId?: number;
	orderId?: EntityId;
	partId: EntityId;
	quantity: Quantity;
	dueDate: ISODateString;
	allocatedQuantity?: Quantity;
	shippedQuantity?: Quantity;
	remainingQuantity?: Quantity;
	reference?: string | null;
	overdue?: boolean | null;
	sourceTrace?: SourceTrace;
}

export interface SalesOrder {
	id: EntityId;
	inventreeId?: number;
	orderNumber: string;
	customerId?: EntityId | null;
	customerName?: string | null;
	status: SalesOrderStatus;
	statusCode?: number | null;
	statusLabel?: string | null;
	creationDate?: ISODateString | null;
	startDate?: ISODateString | null;
	targetDate?: ISODateString | null;
	shipmentDate?: ISODateString | null;
	completeDate?: ISODateString | null;
	projectCode?: string | null;
	isOverdue?: boolean | null;
	lines: SalesOrderLine[];
	sourceLayer: Extract<PlanningLayer, 'historical-actuals' | 'committed-plan'>;
	sourceTrace?: SourceTrace;
}
