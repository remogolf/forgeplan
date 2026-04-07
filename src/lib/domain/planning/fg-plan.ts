import type { DelayReasonCode, EntityId, ISODateString, Quantity, ScenarioId, DayBucketKey } from '$lib/types/common';

export type FGCoverageStatus = 'covered' | 'covered-at-risk' | 'short';

export interface FGPlanBucket {
	partId: EntityId;
	bucketKey: DayBucketKey;
	startDate: ISODateString;
	endDate: ISODateString;
	openingStock: Quantity;
	incomingSupply: Quantity;
	overdueIncomingSupply: Quantity;
	availableBeforeDemand: Quantity;
	committedDemand: Quantity;
	projectedDemand: Quantity;
	demand: Quantity;
	shortage: Quantity;
	requiredBuildQuantity: Quantity;
	closingStock: Quantity;
	coverageStatus: FGCoverageStatus;
	supplyRiskReasons: Array<Exclude<DelayReasonCode, 'none'>>;
	sourceBuildOrderIds: EntityId[];
	overdueSourceBuildOrderIds: EntityId[];
	relatedDemandSignalIds: EntityId[];
	relatedSalesOrderIds: EntityId[];
}

export interface FGPlan {
	scenarioId: ScenarioId;
	partId: EntityId;
	buckets: FGPlanBucket[];
}
