export type EntityId = string;
export type ScenarioId = EntityId;
export type ISODateString = `${number}-${number}-${number}`;
export type ISODateTimeString = string;
export type DayBucketKey = ISODateString;
export type Quantity = number;
export type Nullable<T> = T | null;
export type DecimalString = string;
export type ExternalSystem = 'inventree';

export type PlanningLayer = 'historical-actuals' | 'committed-plan' | 'scenario-plan';
export type BucketGranularity = 'day' | 'week' | 'month';
export type CapacityStatus = 'within-capacity' | 'over-capacity' | 'deferred' | 'unreviewed';
export type FeasibilityStatus = 'feasible' | 'at-risk' | 'infeasible' | 'unreviewed';
export type DelayReasonCode =
	| 'none'
	| 'fg-shortage'
	| 'bo-capacity-constraint'
	| 'bo-lead-time'
	| 'component-shortage'
	| 'material-arrival-delay'
	| 'supplier-lead-time'
	| 'late-committed-po'
	| 'late-po-release'
	| 'overdue-committed-bo'
	| 'missing-bom-data'
	| 'missing-supplier-part'
	| 'missing-supplier-lead-time'
	| 'manual-review';
export type TimelineStatus = 'actual' | 'committed' | 'scenario' | 'at-risk' | 'late' | 'placeholder';
export type RelatedObjectType =
	| 'part'
	| 'sales-order'
	| 'build-order'
	| 'purchase-order'
	| 'stock-position'
	| 'scenario'
	| 'timeline-item';

export interface DateRange {
	start: ISODateString;
	end: ISODateString;
}

export interface ProjectionBucket {
	key: DayBucketKey;
	startDate: ISODateString;
	endDate: ISODateString;
	granularity: BucketGranularity;
}

export interface QuantityRule {
	minimumOrderQuantity?: Quantity | null;
	orderMultiple?: Quantity | null;
	lotSize?: Quantity | null;
}

export interface AuditStamp {
	createdAt: ISODateTimeString;
	updatedAt: ISODateTimeString;
}

export interface SourceTrace {
	system: ExternalSystem;
	recordType: string;
	recordId: number;
	path?: string;
}

export type SupplyCoverageStatus = 'covered-on-time' | 'covered-late' | 'short';
