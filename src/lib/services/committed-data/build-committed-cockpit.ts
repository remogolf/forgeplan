import type { BOM, BOMLine } from '$lib/domain/inventory/bom';
import type { Part } from '$lib/domain/inventory/part';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { PurchaseOrder, PurchaseOrderLine } from '$lib/domain/orders/purchase-order';
import type { SalesOrder, SalesOrderLine } from '$lib/domain/orders/sales-order';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type { EntityId } from '$lib/types/common';
import type {
	CommittedDataFoundation
} from '$lib/services/committed-data/load-committed-foundation';

export interface CommittedCockpitFocusOption {
	id: EntityId;
	sku: string;
	name: string;
	componentCount: number;
	openSalesLineCount: number;
}

export interface CommittedDemandBucketView {
	dueDate: string;
	orderCount: number;
	lineCount: number;
	totalQuantity: number;
	allocatedQuantity: number;
	shippedQuantity: number;
	remainingQuantity: number;
	orderNumbers: string[];
}

export interface CommittedTimelineEvent {
	id: string;
	type: 'sales-order' | 'build-order' | 'purchase-order';
	label: string;
	date: string;
	status: string;
	quantity: number;
	referenceIds: string[];
	note?: string | null;
}

export interface CommittedFGSnapshot {
	stockPositionCount: number;
	quantityOnHand: number;
	quantityAllocated: number;
	quantityAvailable: number;
	committedSalesQuantity: number;
	committedSalesRemainingQuantity: number;
	openBuildQuantity: number;
	openBuildRemainingQuantity: number;
}

export interface CommittedBuildRow {
	id: EntityId;
	orderNumber: string;
	status: string;
	quantity: number;
	completedQuantity: number;
	remainingQuantity: number;
	plannedStartDate: string | null;
	plannedFinishDate: string | null;
	isExternal: boolean;
}

export interface CommittedPurchaseCoverageRow {
	componentPartId: EntityId;
	componentSku: string;
	componentName: string;
	quantityPer: number;
	stockOnHand: number;
	stockAvailable: number;
	openPurchaseQuantity: number;
	openPurchaseOrderCount: number;
	supplierOptionCount: number;
	bestLeadTimeDays: number | null;
	hasLeadTimeGap: boolean;
	hasAmbiguousLeadTime: boolean;
	leadTimeSourceLabels: string[];
	openPurchaseOrderNumbers: string[];
}

export interface CommittedSalesCommitmentRow {
	id: EntityId;
	orderId: EntityId;
	orderNumber: string;
	customerName: string | null;
	status: string;
	dueDate: string;
	quantity: number;
	allocatedQuantity: number;
	shippedQuantity: number;
	remainingQuantity: number;
}

export interface CommittedCockpitSummary {
	openSalesOrderCount: number;
	openBuildOrderCount: number;
	openPurchaseOrderCount: number;
	componentCount: number;
	supplierOptionCount: number;
	issueCount: number;
}

export interface CommittedCockpitView {
	generatedAt: string;
	focusPartId: EntityId | null;
	focusPart: Part | null;
	focusOptions: CommittedCockpitFocusOption[];
	summary: CommittedCockpitSummary;
	demandBuckets: CommittedDemandBucketView[];
	timelineEvents: CommittedTimelineEvent[];
	fgSnapshot: CommittedFGSnapshot | null;
	buildOrders: CommittedBuildRow[];
	componentCoverage: CommittedPurchaseCoverageRow[];
	salesCommitments: CommittedSalesCommitmentRow[];
	issues: CommittedDataFoundation['issues'];
}

function sum(values: number[]): number {
	return values.reduce((total, value) => total + value, 0);
}

function unique<TValue>(values: TValue[]): TValue[] {
	return [...new Set(values)];
}

function compareByDate(left: { date: string }, right: { date: string }): number {
	return left.date.localeCompare(right.date);
}

function compareCommitmentByDueDate(
	left: { dueDate: string },
	right: { dueDate: string }
): number {
	return left.dueDate.localeCompare(right.dueDate);
}

function mapSalesCommitments(
	salesOrders: SalesOrder[],
	focusPartId: EntityId
): CommittedSalesCommitmentRow[] {
	return salesOrders
		.flatMap((order) =>
			order.lines
				.filter((line) => line.partId === focusPartId)
				.map((line) => ({
					id: line.id,
					orderId: order.id,
					orderNumber: order.orderNumber,
					customerName: order.customerName ?? null,
					status: order.statusLabel ?? order.status,
					dueDate: line.dueDate,
					quantity: line.quantity,
					allocatedQuantity: line.allocatedQuantity ?? 0,
					shippedQuantity: line.shippedQuantity ?? 0,
					remainingQuantity: line.remainingQuantity ?? line.quantity
				}))
		)
		.sort(compareCommitmentByDueDate);
}

function groupDemandBuckets(
	salesCommitments: CommittedSalesCommitmentRow[]
): CommittedDemandBucketView[] {
	const grouped = new Map<string, CommittedSalesCommitmentRow[]>();

	for (const commitment of salesCommitments) {
		const existing = grouped.get(commitment.dueDate);

		if (existing) {
			existing.push(commitment);
			continue;
		}

		grouped.set(commitment.dueDate, [commitment]);
	}

	return [...grouped.entries()]
		.map(([dueDate, commitments]) => ({
			dueDate,
			orderCount: unique(commitments.map((commitment) => commitment.orderId)).length,
			lineCount: commitments.length,
			totalQuantity: sum(commitments.map((commitment) => commitment.quantity)),
			allocatedQuantity: sum(commitments.map((commitment) => commitment.allocatedQuantity)),
			shippedQuantity: sum(commitments.map((commitment) => commitment.shippedQuantity)),
			remainingQuantity: sum(commitments.map((commitment) => commitment.remainingQuantity)),
			orderNumbers: unique(commitments.map((commitment) => commitment.orderNumber))
		}))
		.sort(compareCommitmentByDueDate);
}

function buildFGSnapshot(
	stockPositions: StockPosition[],
	buildOrders: BuildOrder[],
	salesCommitments: CommittedSalesCommitmentRow[]
): CommittedFGSnapshot {
	return {
		stockPositionCount: stockPositions.length,
		quantityOnHand: sum(stockPositions.map((position) => position.quantityOnHand)),
		quantityAllocated: sum(stockPositions.map((position) => position.quantityAllocated)),
		quantityAvailable: sum(stockPositions.map((position) => position.quantityAvailable)),
		committedSalesQuantity: sum(salesCommitments.map((commitment) => commitment.quantity)),
		committedSalesRemainingQuantity: sum(
			salesCommitments.map((commitment) => commitment.remainingQuantity)
		),
		openBuildQuantity: sum(buildOrders.map((order) => order.quantity)),
		openBuildRemainingQuantity: sum(buildOrders.map((order) => order.remainingQuantity ?? order.quantity))
	};
}

function mapBuildRows(buildOrders: BuildOrder[]): CommittedBuildRow[] {
	return buildOrders
		.map((buildOrder) => ({
			id: buildOrder.id,
			orderNumber: buildOrder.orderNumber,
			status: buildOrder.statusLabel ?? buildOrder.status,
			quantity: buildOrder.quantity,
			completedQuantity: buildOrder.completedQuantity ?? 0,
			remainingQuantity: buildOrder.remainingQuantity ?? buildOrder.quantity,
			plannedStartDate: buildOrder.plannedStartDate ?? null,
			plannedFinishDate: buildOrder.plannedFinishDate ?? null,
			isExternal: buildOrder.isExternal ?? false
		}))
		.sort((left, right) =>
			(left.plannedFinishDate ?? '9999-12-31').localeCompare(right.plannedFinishDate ?? '9999-12-31')
		);
}

function mapTimelineEvents(
	salesCommitments: CommittedSalesCommitmentRow[],
	buildRows: CommittedBuildRow[],
	relevantPurchaseOrders: PurchaseOrder[],
	relevantPurchaseOrderLines: PurchaseOrderLine[],
	partById: Map<EntityId, Part>
): CommittedTimelineEvent[] {
	const purchaseOrderByLineId = new Map<EntityId, PurchaseOrder>();

	for (const order of relevantPurchaseOrders) {
		for (const line of order.lines) {
			purchaseOrderByLineId.set(line.id, order);
		}
	}

	const salesEvents: CommittedTimelineEvent[] = salesCommitments.map((commitment) => ({
		id: `${commitment.id}:timeline`,
		type: 'sales-order',
		label: commitment.orderNumber,
		date: commitment.dueDate,
		status: commitment.status,
		quantity: commitment.remainingQuantity,
		referenceIds: [commitment.orderId],
		note: commitment.customerName
	}));

	const buildEvents: CommittedTimelineEvent[] = buildRows
		.filter((row) => row.plannedFinishDate)
		.map((row) => ({
			id: `${row.id}:timeline`,
			type: 'build-order',
			label: row.orderNumber,
			date: row.plannedFinishDate ?? '',
			status: row.status,
			quantity: row.remainingQuantity,
			referenceIds: [row.id]
		}));

	const purchaseEvents: CommittedTimelineEvent[] = relevantPurchaseOrderLines
		.filter((line) => line.requiredReceiptDate)
		.map((line) => {
			const order = purchaseOrderByLineId.get(line.id);
			const part = partById.get(line.partId);

			return {
				id: `${line.id}:timeline`,
				type: 'purchase-order',
				label: order?.orderNumber ?? line.id,
				date: line.requiredReceiptDate ?? '',
				status: order?.statusLabel ?? order?.status ?? 'Unknown',
				quantity: line.outstandingQuantity ?? line.quantity,
				referenceIds: [line.id, line.partId],
				note: part ? `${part.sku} ${part.name}` : null
			} satisfies CommittedTimelineEvent;
		});

	return [...salesEvents, ...buildEvents, ...purchaseEvents].sort(compareByDate);
}

function buildComponentCoverage(
	bom: BOM | null,
	parts: Part[],
	stockPositions: StockPosition[],
	purchaseOrders: PurchaseOrder[],
	supplierParts: SupplierPart[],
	leadTimes: LeadTimeInfo[]
): CommittedPurchaseCoverageRow[] {
	if (!bom) {
		return [];
	}

	const partById = new Map(parts.map((part) => [part.id, part]));
	const stockByPartId = new Map<EntityId, StockPosition[]>();

	for (const stockPosition of stockPositions) {
		const existing = stockByPartId.get(stockPosition.partId);

		if (existing) {
			existing.push(stockPosition);
			continue;
		}

		stockByPartId.set(stockPosition.partId, [stockPosition]);
	}

	const supplierPartsByPartId = new Map<EntityId, SupplierPart[]>();

	for (const supplierPart of supplierParts) {
		const existing = supplierPartsByPartId.get(supplierPart.partId);

		if (existing) {
			existing.push(supplierPart);
			continue;
		}

		supplierPartsByPartId.set(supplierPart.partId, [supplierPart]);
	}

	const leadTimesBySupplierPartId = new Map<EntityId, LeadTimeInfo[]>();

	for (const leadTime of leadTimes) {
		const existing = leadTimesBySupplierPartId.get(leadTime.supplierPartId);

		if (existing) {
			existing.push(leadTime);
			continue;
		}

		leadTimesBySupplierPartId.set(leadTime.supplierPartId, [leadTime]);
	}

	const purchaseOrderLines = purchaseOrders.flatMap((order) => order.lines);

	return bom.lines
		.map((line: BOMLine) => {
			const component = partById.get(line.componentPartId);

			if (!component) {
				return null;
			}

			const componentStock = stockByPartId.get(line.componentPartId) ?? [];
			const componentSupplierParts = supplierPartsByPartId.get(line.componentPartId) ?? [];
			const openPurchaseLines = purchaseOrderLines.filter(
				(purchaseOrderLine) => purchaseOrderLine.partId === line.componentPartId
			);
			const leadTimeCandidates = componentSupplierParts.flatMap(
				(supplierPart) => leadTimesBySupplierPartId.get(supplierPart.id) ?? []
			);
			const validLeadTimes = leadTimeCandidates.filter((leadTime) => leadTime.isValid);
			const bestLeadTimeDays =
				validLeadTimes.length > 0
					? Math.min(...validLeadTimes.map((leadTime) => leadTime.leadTimeDays ?? Number.POSITIVE_INFINITY))
					: null;

			return {
				componentPartId: component.id,
				componentSku: component.sku,
				componentName: component.name,
				quantityPer: line.quantityPer,
				stockOnHand: sum(componentStock.map((position) => position.quantityOnHand)),
				stockAvailable: sum(componentStock.map((position) => position.quantityAvailable)),
				openPurchaseQuantity: sum(
					openPurchaseLines.map((purchaseOrderLine) => purchaseOrderLine.outstandingQuantity ?? purchaseOrderLine.quantity)
				),
				openPurchaseOrderCount: unique(
					openPurchaseLines.map((purchaseOrderLine) => purchaseOrderLine.sourceTrace?.path ?? purchaseOrderLine.id)
				).length,
				supplierOptionCount: componentSupplierParts.length,
				bestLeadTimeDays:
					bestLeadTimeDays === Number.POSITIVE_INFINITY ? null : bestLeadTimeDays,
				hasLeadTimeGap: componentSupplierParts.length > 0 && validLeadTimes.length === 0,
				hasAmbiguousLeadTime: leadTimeCandidates.some((leadTime) => leadTime.isAmbiguous),
				leadTimeSourceLabels: unique(
					leadTimeCandidates.map(
						(leadTime) =>
							leadTime.templateName ??
							leadTime.sourceType.replaceAll('-', ' ')
					)
				),
				openPurchaseOrderNumbers: unique(
					openPurchaseLines
						.map(
							(purchaseOrderLine) =>
								purchaseOrders.find((order) =>
									order.lines.some((lineItem) => lineItem.id === purchaseOrderLine.id)
								)?.orderNumber
						)
						.filter((value): value is string => Boolean(value))
				)
			} satisfies CommittedPurchaseCoverageRow;
		})
		.filter((row): row is CommittedPurchaseCoverageRow => row !== null)
		.sort((left, right) => left.componentSku.localeCompare(right.componentSku));
}

export function buildCommittedCockpitView(
	foundation: CommittedDataFoundation,
	focusPartId?: EntityId | null
): CommittedCockpitView {
	const finishedGoods = foundation.parts
		.filter((part) => part.type === 'finished-good')
		.sort((left, right) => left.sku.localeCompare(right.sku));
	const bomByParentId = new Map(foundation.boms.map((bom) => [bom.parentPartId, bom]));
	const selectedFocusPart =
		finishedGoods.find((part) => part.id === focusPartId) ?? finishedGoods[0] ?? null;

	const focusOptions = finishedGoods.map((part) => {
		const bom = bomByParentId.get(part.id);
		const openSalesLineCount = foundation.salesOrders.reduce(
			(total, salesOrder) =>
				total + salesOrder.lines.filter((line) => line.partId === part.id).length,
			0
		);

		return {
			id: part.id,
			sku: part.sku,
			name: part.name,
			componentCount: bom?.lines.length ?? 0,
			openSalesLineCount
		} satisfies CommittedCockpitFocusOption;
	});

	if (!selectedFocusPart) {
		return {
			generatedAt: foundation.generatedAt,
			focusPartId: null,
			focusPart: null,
			focusOptions,
			summary: {
				openSalesOrderCount: 0,
				openBuildOrderCount: 0,
				openPurchaseOrderCount: 0,
				componentCount: 0,
				supplierOptionCount: 0,
				issueCount: foundation.issues.length
			},
			demandBuckets: [],
			timelineEvents: [],
			fgSnapshot: null,
			buildOrders: [],
			componentCoverage: [],
			salesCommitments: [],
			issues: foundation.issues
		};
	}

	const selectedBom = bomByParentId.get(selectedFocusPart.id) ?? null;
	const componentPartIds = unique(selectedBom?.lines.map((line) => line.componentPartId) ?? []);
	const salesCommitments = mapSalesCommitments(foundation.salesOrders, selectedFocusPart.id);
	const demandBuckets = groupDemandBuckets(salesCommitments);
	const fgStockPositions = foundation.stockPositions.filter(
		(stockPosition) => stockPosition.partId === selectedFocusPart.id
	);
	const relevantBuildOrders = foundation.buildOrders.filter(
		(buildOrder) => buildOrder.partId === selectedFocusPart.id
	);
	const buildRows = mapBuildRows(relevantBuildOrders);
	const relevantPurchaseOrders = foundation.purchaseOrders
		.map((order) => ({
			...order,
			lines: order.lines.filter((line) => componentPartIds.includes(line.partId))
		}))
		.filter((order) => order.lines.length > 0);
	const timelineEvents = mapTimelineEvents(
		salesCommitments,
		buildRows,
		relevantPurchaseOrders,
		relevantPurchaseOrders.flatMap((order) => order.lines),
		new Map(foundation.parts.map((part) => [part.id, part]))
	);
	const componentCoverage = buildComponentCoverage(
		selectedBom,
		foundation.parts,
		foundation.stockPositions.filter((stockPosition) => componentPartIds.includes(stockPosition.partId)),
		relevantPurchaseOrders,
		foundation.supplierParts.filter((supplierPart) => componentPartIds.includes(supplierPart.partId)),
		foundation.leadTimes.filter((leadTime) => componentPartIds.includes(leadTime.partId))
	);

	return {
		generatedAt: foundation.generatedAt,
		focusPartId: selectedFocusPart.id,
		focusPart: selectedFocusPart,
		focusOptions,
		summary: {
			openSalesOrderCount: unique(salesCommitments.map((commitment) => commitment.orderId)).length,
			openBuildOrderCount: buildRows.length,
			openPurchaseOrderCount: relevantPurchaseOrders.length,
			componentCount: componentPartIds.length,
			supplierOptionCount: sum(componentCoverage.map((row) => row.supplierOptionCount)),
			issueCount: foundation.issues.length
		},
		demandBuckets,
		timelineEvents,
		fgSnapshot: buildFGSnapshot(fgStockPositions, relevantBuildOrders, salesCommitments),
		buildOrders: buildRows,
		componentCoverage,
		salesCommitments,
		issues: foundation.issues
	};
}
