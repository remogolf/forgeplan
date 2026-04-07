import type {
	EntityId,
	ISODateString,
	Quantity,
	ScenarioId,
	SupplyCoverageStatus,
	DayBucketKey
} from '$lib/types/common';

export type ComponentDemandSourceType = 'planned-build-order' | 'committed-build-order';

export interface ComponentDemand {
	id: EntityId;
	scenarioId: ScenarioId;
	componentPartId: EntityId;
	parentPartId: EntityId;
	sourceType: ComponentDemandSourceType;
	sourceBuildOrderId: EntityId;
	requiredDate: ISODateString;
	requiredBucketKey: DayBucketKey;
	demandQuantity: Quantity;
	relatedSalesOrderIds: EntityId[];
}

export interface ComponentDemandCoverage {
	id: EntityId;
	scenarioId: ScenarioId;
	componentPartId: EntityId;
	parentPartId: EntityId;
	sourceBuildOrderId: EntityId;
	requiredDate: ISODateString;
	requiredBucketKey: DayBucketKey;
	demandQuantity: Quantity;
	quantityCoveredOnTime: Quantity;
	shortageQuantity: Quantity;
	earliestCoverageDate: ISODateString | null;
	coverageStatus: SupplyCoverageStatus;
	consumedSupplyReferenceIds: EntityId[];
	relatedSalesOrderIds: EntityId[];
}
