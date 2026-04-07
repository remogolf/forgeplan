import type {
	AuditStamp,
	BucketGranularity,
	EntityId,
	ISODateString,
	ISODateTimeString,
	PlanningLayer,
	ProjectionBucket,
	Quantity,
	QuantityRule,
	ScenarioId,
	DayBucketKey
} from '$lib/types/common';

export interface PlanningHorizon {
	startDate: ISODateString;
	endDate: ISODateString;
	lookbackWeeks: number;
	bucketGranularity: BucketGranularity;
	bucketKeys: DayBucketKey[];
}

export interface CapacityAssumption {
	resourceId: EntityId;
	resourceLabel: string;
	bucketKey: DayBucketKey;
	availableHours?: number | null;
	availableUnits?: Quantity | null;
	notes?: string | null;
}

export interface LeadTimeAssumption {
	subjectType: 'part' | 'finished-good' | 'supplier' | 'supplier-part';
	subjectId: EntityId;
	leadTimeDays: number;
	source: 'manual' | 'committed-data' | 'default';
}

export interface ScenarioCapacityOverride {
	resourceId: EntityId;
	resourceLabel: string;
	bucketKey: DayBucketKey;
	availableUnits: Quantity | null;
	notes?: string | null;
}

export interface ScenarioLeadTimeOverride {
	subjectType: 'finished-good' | 'supplier-part';
	subjectId: EntityId;
	partId?: EntityId | null;
	supplierId?: EntityId | null;
	label?: string | null;
	leadTimeDays: number | null;
}

export interface ScenarioScheduleOverride {
	entityType: 'sales-order' | 'build-order' | 'purchase-recommendation';
	entityId: EntityId;
	startDate: ISODateString | null;
	endDate: ISODateString | null;
}

export interface ScenarioBaselineReference {
	focusPartId: EntityId | null;
	generatedAt: ISODateTimeString | null;
}

export interface ScenarioQuantityRule extends QuantityRule {
	partId: EntityId;
}

export interface ScenarioPolicyFlags {
	useCommittedOrdersAsSupply: boolean;
	allowPastDuePurchaseReleases: boolean;
	allowSplitBuildOrders: boolean;
	preserveCommittedOrderDates: boolean;
	capacitySmoothingHorizonWeeks: number | null;
}

export interface Scenario extends AuditStamp {
	id: ScenarioId;
	name: string;
	description?: string;
	notes?: string | null;
	layer: Extract<PlanningLayer, 'scenario-plan'>;
	baseline: ScenarioBaselineReference;
	horizon: PlanningHorizon;
	projectionBuckets: ProjectionBucket[];
	defaultCapacityUnits: Quantity | null;
	capacityOverrides: ScenarioCapacityOverride[];
	capacityAssumptions: CapacityAssumption[];
	leadTimeOverrides: ScenarioLeadTimeOverride[];
	leadTimeAssumptions: LeadTimeAssumption[];
	scheduleOverrides: ScenarioScheduleOverride[];
	quantityRules: ScenarioQuantityRule[];
	policyFlags: ScenarioPolicyFlags;
}
