import type {
	DelayReasonCode,
	EntityId,
	FeasibilityStatus,
	ISODateString,
	Quantity,
	QuantityRule,
	ScenarioId
} from '$lib/types/common';
import type { QuantityRuleApplication } from '$lib/domain/planning/rules';

export interface POPlanRecommendation {
	id: EntityId;
	partId: EntityId;
	supplierPartId: EntityId | null;
	supplierId: EntityId | null;
	supplierName?: string | null;
	shortageQuantity: Quantity;
	quantity: Quantity;
	requiredReceiptDate: ISODateString;
	projectedReceiptDate: ISODateString | null;
	orderReleaseDate: ISODateString | null;
	supplierLeadTimeDays: number | null;
	quantityRule?: QuantityRule;
	quantityRuleApplications: QuantityRuleApplication[];
	feasibilityStatus: FeasibilityStatus;
	delayReason: Exclude<DelayReasonCode, 'none'> | null;
	delayReasons: Array<Exclude<DelayReasonCode, 'none'>>;
	relatedBuildOrderIds: EntityId[];
	relatedSalesOrderIds: EntityId[];
	sourceShortageBucketKeys: string[];
}

export interface POPlan {
	scenarioId: ScenarioId;
	partId: EntityId;
	recommendations: POPlanRecommendation[];
}
