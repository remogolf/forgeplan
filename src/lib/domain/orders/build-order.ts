import type { EntityId, ISODateString, PlanningLayer, Quantity, SourceTrace } from '$lib/types/common';

export type BuildOrderStatus =
	| 'pending'
	| 'released'
	| 'in-progress'
	| 'on-hold'
	| 'complete'
	| 'cancelled'
	| 'external'
	| 'unknown';

export interface BuildOrder {
	id: EntityId;
	inventreeId?: number;
	orderNumber: string;
	partId: EntityId;
	quantity: Quantity;
	completedQuantity?: Quantity;
	remainingQuantity?: Quantity;
	plannedStartDate?: ISODateString | null;
	plannedFinishDate?: ISODateString | null;
	completedAt?: ISODateString | null;
	status: BuildOrderStatus;
	statusCode?: number | null;
	statusLabel?: string | null;
	salesOrderId?: EntityId | null;
	isExternal?: boolean;
	isOverdue?: boolean | null;
	sourceLayer: Extract<PlanningLayer, 'historical-actuals' | 'committed-plan' | 'scenario-plan'>;
	sourceTrace?: SourceTrace;
}
