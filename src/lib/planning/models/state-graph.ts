import type { Part } from '$lib/domain/inventory/part';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { BOM } from '$lib/domain/inventory/bom';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { BOPlan } from '$lib/domain/planning/bo-plan';
import type { ComponentDemand, ComponentDemandCoverage } from '$lib/domain/planning/component-demand';
import type { ComponentPlan } from '$lib/domain/planning/component-plan';
import type { DemandProjectionEntry, DemandTimeline } from '$lib/domain/planning/demand';
import type { FGPlan } from '$lib/domain/planning/fg-plan';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';
import type { POPlan } from '$lib/domain/planning/po-plan';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { SOImpactSummary } from '$lib/domain/planning/so-impact';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type { EntityId } from '$lib/types/common';
import type { PlanningFocusOption } from '$lib/types/ui';
import type { DemandToBuildSliceSummary } from '$lib/services/planning/demand-to-build-slice';

export interface RawPlanningInputsState {
	focusOptions: PlanningFocusOption[];
	focusPartId: EntityId | null;
	focusPart: Part | null;
	scenario: Scenario | null;
	projectedDemandEntries: DemandProjectionEntry[];
	parts: Part[];
	boms: BOM[];
	stockPositions: StockPosition[];
	committedSalesOrders: SalesOrder[];
	committedBuildOrders: BuildOrder[];
	committedPurchaseOrders: PurchaseOrder[];
	supplierParts: SupplierPart[];
	leadTimes: LeadTimeInfo[];
	issues: PlanningIssue[];
}

export interface DemandTimelineState {
	timelines: DemandTimeline[];
	focusTimeline: DemandTimeline | null;
}

export interface FGNettingState {
	plans: FGPlan[];
	focusPlan: FGPlan | null;
	issues: PlanningIssue[];
}

export interface FGShortageItem {
	partId: EntityId;
	bucketKey: string;
	startDate: string;
	endDate: string;
	shortageQuantity: number;
	requiredBuildQuantity: number;
	relatedSalesOrderIds: EntityId[];
}

export interface FGShortageState {
	items: FGShortageItem[];
	totalShortageQuantity: number;
	firstShortageBucketKey: string | null;
}

export interface BOScheduleState {
	plans: BOPlan[];
	focusPlan: BOPlan | null;
}

export interface ComponentDemandState {
	demands: ComponentDemand[];
}

export interface ComponentNettingState {
	plans: ComponentPlan[];
	coverage: ComponentDemandCoverage[];
}

export interface POScheduleState {
	plans: POPlan[];
	issues: PlanningIssue[];
}

export interface FeasibilityCorrectionState {
	adjustedBuildPlans: BOPlan[];
	adjustedPurchasePlans: POPlan[];
	salesOrderImpact: SOImpactSummary;
	issues: PlanningIssue[];
}

export interface SOOutcomeState {
	summary: SOImpactSummary | null;
}

export interface PlanningStateGraph {
	rawInputs: RawPlanningInputsState;
	demandTimeline: DemandTimelineState;
	fgNetting: FGNettingState;
	fgShortage: FGShortageState;
	boSchedule: BOScheduleState;
	componentDemand: ComponentDemandState;
	componentNetting: ComponentNettingState;
	poSchedule: POScheduleState;
	feasibilityCorrection: FeasibilityCorrectionState;
	soOutcome: SOOutcomeState;
	summary: DemandToBuildSliceSummary | null;
}
