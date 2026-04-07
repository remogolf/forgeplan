import type { DelayReasonCode, EntityId, ISODateString, Quantity, ScenarioId } from '$lib/types/common';

export interface SOCoverageSources {
	openingStockQuantity: Quantity;
	committedBOQuantity: Quantity;
	committedBOIds: EntityId[];
	recommendedBOQuantity: Quantity;
	recommendedBOIds: EntityId[];
}

export interface SOImpactLine {
	salesOrderId: EntityId;
	salesOrderLineId: EntityId;
	partId: EntityId;
	originalDueDate: ISODateString;
	feasibleDueDate: ISODateString | null;
	onTime: boolean;
	isAtRisk: boolean;
	riskReasons: Array<Exclude<DelayReasonCode, 'none'>>;
	delayReason: Exclude<DelayReasonCode, 'none'> | null;
	delayReasons: Array<Exclude<DelayReasonCode, 'none'>>;
	blockingComponentPartIds: EntityId[];
	impactedByBuildOrderIds: EntityId[];
	impactedByPurchaseRecommendationIds: EntityId[];
	coverageSources: SOCoverageSources;
}

export interface SOImpactSummary {
	scenarioId: ScenarioId;
	items: SOImpactLine[];
}
