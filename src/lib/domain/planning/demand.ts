import type {
	BucketGranularity,
	EntityId,
	ISODateString,
	PlanningLayer,
	ProjectionBucket,
	Quantity,
	ScenarioId,
	DayBucketKey
} from '$lib/types/common';

export interface HistoricalDemandBucket {
	bucketKey: DayBucketKey;
	startDate: ISODateString;
	endDate: ISODateString;
	/** Sum of shippedQuantity (falling back to quantity) from fulfilled SO lines in this week. */
	actualQuantity: number;
	orderCount: number;
}

export interface HistoricalDemandSeries {
	partId: EntityId;
	/** Sorted oldest-first. */
	buckets: HistoricalDemandBucket[];
	lookbackWeeks: number;
}

export interface DemandProjectionEntry {
	id: EntityId;
	scenarioId: ScenarioId;
	partId: EntityId;
	bucketKey: DayBucketKey;
	quantity: Quantity;
	note?: string | null;
}

export type DemandSignalSourceType = 'committed-sales-order-line' | 'projected-demand';

export interface DemandSignal {
	id: EntityId;
	scenarioId: ScenarioId;
	partId: EntityId;
	bucketKey: DayBucketKey;
	requiredDate: ISODateString;
	quantity: Quantity;
	layer: Extract<PlanningLayer, 'committed-plan' | 'scenario-plan'>;
	sourceType: DemandSignalSourceType;
	sourceId: EntityId;
	label: string;
	salesOrderId?: EntityId | null;
	salesOrderLineId?: EntityId | null;
	note?: string | null;
}

export interface DemandBucket {
	bucket: ProjectionBucket;
	committedSalesOrderDemand: Quantity;
	projectedSalesOrderDemand: Quantity;
	totalDemand: Quantity;
}

export interface DemandTimeline {
	scenarioId: ScenarioId;
	partId: EntityId;
	granularity: BucketGranularity;
	layers: Array<Extract<PlanningLayer, 'committed-plan' | 'scenario-plan'>>;
	buckets: DemandBucket[];
	signals: DemandSignal[];
}
