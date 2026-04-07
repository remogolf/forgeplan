import type { DelayReasonCode, EntityId } from '$lib/types/common';

export interface PlanningIssue {
	id: EntityId;
	severity: 'warning' | 'error';
	code: Exclude<DelayReasonCode, 'none'>;
	message: string;
	partId?: EntityId | null;
	buildOrderId?: EntityId | null;
	purchaseRecommendationId?: EntityId | null;
	salesOrderIds?: EntityId[];
}
