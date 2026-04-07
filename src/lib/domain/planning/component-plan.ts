import type {
	EntityId,
	ISODateString,
	Quantity,
	ScenarioId,
	SupplyCoverageStatus,
	DayBucketKey
} from '$lib/types/common';

export interface ComponentPlanLine {
	id: EntityId;
	componentPartId: EntityId;
	parentPartId: EntityId;
	bucketKey: DayBucketKey;
	startDate: ISODateString;
	endDate: ISODateString;
	grossDemand: Quantity;
	openingStock: Quantity;
	incomingCommittedSupply: Quantity;
	shortage: Quantity;
	requiredPurchaseQuantity: Quantity;
	closingStock: Quantity;
	requiredDate: ISODateString;
	netAvailabilityStatus: SupplyCoverageStatus;
	sourceBuildOrderIds: EntityId[];
	relatedSalesOrderIds: EntityId[];
	relatedPurchaseOrderIds: EntityId[];
	sourceBucketKey: DayBucketKey;
}

export interface ComponentPlan {
	scenarioId: ScenarioId;
	componentPartId: EntityId;
	lines: ComponentPlanLine[];
}
