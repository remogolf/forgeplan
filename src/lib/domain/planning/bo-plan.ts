import type {
	CapacityStatus,
	DelayReasonCode,
	EntityId,
	FeasibilityStatus,
	ISODateString,
	Quantity,
	ScenarioId,
	DayBucketKey
} from '$lib/types/common';

export interface BuildCapacityAllocation {
	resourceId: EntityId;
	bucketKey: DayBucketKey;
	requestedQuantity: Quantity;
	allocatedQuantity: Quantity;
	status: CapacityStatus;
}

export interface BOPlanRecommendation {
	id: EntityId;
	partId: EntityId;
	requestedQuantity: Quantity;
	requestedFinishDate: ISODateString;
	capacityPlannedStartDate: ISODateString | null;
	capacityPlannedFinishDate: ISODateString | null;
	plannedStartDate: ISODateString | null;
	plannedFinishDate: ISODateString | null;
	capacityStatus: CapacityStatus;
	feasibilityStatus: FeasibilityStatus;
	delayReason: Exclude<DelayReasonCode, 'none'> | null;
	delayReasons: Array<Exclude<DelayReasonCode, 'none'>>;
	materialFeasible: boolean;
	earliestMaterialReadyDate: ISODateString | null;
	materialDelayReason: Exclude<DelayReasonCode, 'none'> | null;
	blockingComponentPartIds: EntityId[];
	relatedPurchaseRecommendationIds: EntityId[];
	sourceDemandBucketKey: DayBucketKey;
	consumedDemandBucketKeys: DayBucketKey[];
	relatedSalesOrderIds: EntityId[];
	allocations: BuildCapacityAllocation[];
}

export interface BOPlan {
	scenarioId: ScenarioId;
	partId: EntityId;
	recommendations: BOPlanRecommendation[];
}
