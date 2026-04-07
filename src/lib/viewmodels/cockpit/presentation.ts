import type { DelayReasonCode, EntityId, ISODateString } from '$lib/types/common';
import type { PurchaseOrderStatus } from '$lib/domain/orders/purchase-order';
import type { SalesOrderStatus } from '$lib/domain/orders/sales-order';

export interface CockpitSummaryCard {
	id: string;
	label: string;
	value: number;
	tone: 'neutral' | 'warning' | 'danger';
}

export interface CommittedSORowViewModel {
	key: string;
	id: EntityId;
	orderLabel: string;
	status: SalesOrderStatus;
	displayStatus: 'on-time' | 'late';
	targetDate: ISODateString | null;
	relatedBuildOrderIds: EntityId[];
}

export interface ComponentShortageRowViewModel {
	key: string;
	partId: EntityId;
	partLabel: string;
	bucketKey: string;
	requiredDate: ISODateString;
	status: 'covered' | 'late' | 'short';
	openingStock: number;
	incomingCommittedSupply: number;
	grossDemand: number;
	shortage: number;
	closingStock: number;
	relatedBuildOrderIds: EntityId[];
	relatedSalesOrderIds: EntityId[];
	relatedPurchaseRecommendationIds: EntityId[];
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>;
}

export interface CockpitSelectionPeggingViewModel {
	label: string;
	quantity: number;
	relatedKey?: string;
}

export interface BORecommendationRowViewModel {
	key: string;
	id: EntityId;
	orderLabel: string;
	bucketKey: string;
	quantity: number;
	coverageSummary: string;
	peggingBreakdown?: CockpitSelectionPeggingViewModel[];
	remnantQuantity?: number;
	capacityStart: ISODateString | null;
	capacityFinish: ISODateString | null;
	materialReadyDate: ISODateString | null;
	plannedStart: ISODateString | null;
	plannedFinish: ISODateString | null;
	status: 'on-time' | 'delayed' | 'blocked';
	capacityStatus: string;
	feasibilityStatus: string;
	blockingPartLabels: string[];
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>;
	relatedSalesOrderIds: EntityId[];
	relatedPurchaseRecommendationIds: EntityId[];
	relatedShortageKeys: string[];
}

export interface CommittedBORowViewModel {
	key: string;
	id: EntityId;
	orderLabel: string;
	partId: EntityId;
	quantity: number;
	status: 'pending' | 'released' | 'in-progress' | 'on-hold' | 'complete' | 'cancelled' | 'external' | 'unknown';
	timingStatus: 'overdue' | 'in-progress' | 'upcoming';
	startDate: ISODateString | null;
	endDate: ISODateString | null;
	relatedSalesOrderIds: EntityId[];
	relatedPurchaseRecommendationIds: EntityId[];
	relatedShortageKeys: string[];
}

export interface CommittedPORowViewModel {
	key: string;
	id: EntityId;
	orderLabel: string;
	partId: EntityId;
	partLabel: string;
	supplierLabel: string;
	outstandingQuantity: number;
	requiredReceiptDate: ISODateString | null;
	status: PurchaseOrderStatus;
	relatedShortageKeys: string[];
	relatedBuildOrderIds: EntityId[];
}

export interface PORecommendationRowViewModel {
	key: string;
	id: EntityId;
	partId: EntityId;
	partLabel: string;
	supplierLabel: string;
	shortageQuantity: number;
	quantity: number;
	quantityRuleLabels: string[];
	coverageSummary: string;
	peggingBreakdown?: CockpitSelectionPeggingViewModel[];
	remnantQuantity?: number;
	requiredReceiptDate: ISODateString;
	projectedReceiptDate: ISODateString | null;
	orderReleaseDate: ISODateString | null;
	leadTimeDays: number | null;
	status: 'on-time' | 'delayed' | 'blocked';
	feasibilityStatus: string;
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>;
	relatedBuildOrderIds: EntityId[];
	relatedSalesOrderIds: EntityId[];
	relatedShortageKeys: string[];
}

export interface SOImpactRowViewModel {
	key: string;
	id: EntityId;
	orderLabel: string;
	lineId: EntityId;
	originalDueDate: ISODateString;
	feasibleDueDate: ISODateString | null;
	status: 'on-time' | 'delayed' | 'blocked';
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>;
	blockingPartLabels: string[];
	relatedBuildOrderIds: EntityId[];
	relatedPurchaseRecommendationIds: EntityId[];
}

export interface CockpitIssueRowViewModel {
	key: string;
	id: EntityId;
	label: string;
	summary: string;
	partLabel?: string | null;
	status: 'on-time' | 'delayed' | 'blocked' | 'warning';
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>;
	relatedBuildOrderIds: EntityId[];
	relatedSalesOrderIds: EntityId[];
	relatedPurchaseRecommendationIds: EntityId[];
	relatedShortageKeys: string[];
}

export function formatDelayReasonLabel(reasonCode: Exclude<DelayReasonCode, 'none'>): string {
	const labels: Record<Exclude<DelayReasonCode, 'none'>, string> = {
		'fg-shortage': 'FG shortage',
		'bo-capacity-constraint': 'BO capacity delay',
		'bo-lead-time': 'BO lead time',
		'component-shortage': 'Component shortage',
		'material-arrival-delay': 'Material arrives late',
		'supplier-lead-time': 'Supplier lead time too long',
		'late-committed-po': 'Committed PO arrives late',
		'late-po-release': 'PO release would already be late',
		'overdue-committed-bo': 'Overdue committed build order',
		'missing-bom-data': 'Missing BOM data',
		'missing-supplier-part': 'Missing supplier mapping',
		'missing-supplier-lead-time': 'Missing supplier lead time',
		'manual-review': 'Manual review required'
	};

	return labels[reasonCode];
}
