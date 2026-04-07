import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { BOM } from '$lib/domain/inventory/bom';
import type { Part } from '$lib/domain/inventory/part';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type {
	InvenTreeBuildRecord,
	InvenTreeCustomStateRecord,
	InvenTreeParameterRecord,
	InvenTreePurchaseOrderLineRecord,
	InvenTreePurchaseOrderRecord,
	InvenTreeSalesOrderLineRecord,
	InvenTreeSalesOrderRecord,
	InvenTreeStockItemRecord,
	InvenTreeSupplierPartRecord
} from '$lib/types/inventree';
import type { NormalizationIssue } from '$lib/normalizers/common';

export interface CapabilityFieldSummary {
	field: string;
	present: number;
	missing: number;
}

export interface CapabilityStatusSummary {
	code: number;
	label: string;
	count: number;
}

export interface CapabilitySection {
	endpoints: string[];
	totalRawRecords: number;
	totalNormalizedRecords: number;
	fields: CapabilityFieldSummary[];
	observedStatuses: CapabilityStatusSummary[];
	usableData: string[];
	missingData: string[];
	ambiguousData: string[];
	assumptions: string[];
}

export interface CommittedFoundationCapabilityReport {
	generatedAt: string;
	salesOrders: CapabilitySection;
	buildOrders: CapabilitySection;
	purchaseOrders: CapabilitySection;
	stock: CapabilitySection;
	bom: CapabilitySection;
	suppliers: CapabilitySection;
	issues: NormalizationIssue[];
}

function summarizeFields<TRecord>(
	records: TRecord[],
	fields: Array<{ name: string; read: (record: TRecord) => unknown }>
): CapabilityFieldSummary[] {
	return fields.map((field) => {
		let present = 0;

		for (const record of records) {
			const value = field.read(record);
			const isPresent = Array.isArray(value)
				? value.length > 0
				: value !== null && value !== undefined && value !== '';

			if (isPresent) {
				present += 1;
			}
		}

		return {
			field: field.name,
			present,
			missing: Math.max(records.length - present, 0)
		};
	});
}

function summarizeStatuses<TRecord extends { status: number; status_text: string }>(
	records: TRecord[],
	statusCatalog: InvenTreeCustomStateRecord[]
): CapabilityStatusSummary[] {
	const counts = new Map<number, CapabilityStatusSummary>();
	const labels = new Map(statusCatalog.map((status) => [status.key, status.label]));

	for (const record of records) {
		const existing = counts.get(record.status);

		if (existing) {
			existing.count += 1;
			continue;
		}

		counts.set(record.status, {
			code: record.status,
			label: labels.get(record.status) ?? record.status_text,
			count: 1
		});
	}

	return [...counts.values()].sort((left, right) => left.code - right.code);
}

export interface BuildCapabilityReportInput {
	salesOrderRecords: InvenTreeSalesOrderRecord[];
	salesOrderLineRecords: InvenTreeSalesOrderLineRecord[];
	salesOrderStatuses: InvenTreeCustomStateRecord[];
	normalizedSalesOrders: SalesOrder[];
	buildRecords: InvenTreeBuildRecord[];
	buildStatuses: InvenTreeCustomStateRecord[];
	normalizedBuildOrders: BuildOrder[];
	purchaseOrderRecords: InvenTreePurchaseOrderRecord[];
	purchaseOrderLineRecords: InvenTreePurchaseOrderLineRecord[];
	purchaseOrderStatuses: InvenTreeCustomStateRecord[];
	normalizedPurchaseOrders: PurchaseOrder[];
	stockRecords: InvenTreeStockItemRecord[];
	normalizedStockPositions: StockPosition[];
	normalizedParts: Part[];
	normalizedBoms: BOM[];
	supplierPartRecords: InvenTreeSupplierPartRecord[];
	parameterRecords: InvenTreeParameterRecord[];
	normalizedSupplierParts: SupplierPart[];
	normalizedLeadTimes: LeadTimeInfo[];
	supplierPartFilterFallbackApplied: boolean;
	parameterTemplateReadFailed: boolean;
	issues: NormalizationIssue[];
	generatedAt: string;
}

export function buildCommittedFoundationCapabilityReport(
	input: BuildCapabilityReportInput
): CommittedFoundationCapabilityReport {
	return {
		generatedAt: input.generatedAt,
		salesOrders: {
			endpoints: ['/api/order/so/', '/api/order/so-line/', '/api/order/so/status/'],
			totalRawRecords: input.salesOrderRecords.length + input.salesOrderLineRecords.length,
			totalNormalizedRecords: input.normalizedSalesOrders.length,
			fields: [
				...summarizeFields(input.salesOrderRecords, [
					{ name: 'target_date', read: (record) => record.target_date },
					{ name: 'status_text', read: (record) => record.status_text },
					{ name: 'customer', read: (record) => record.customer }
				]),
				...summarizeFields(input.salesOrderLineRecords, [
					{ name: 'part', read: (record) => record.part },
					{ name: 'target_date', read: (record) => record.target_date },
					{ name: 'allocated', read: (record) => record.allocated },
					{ name: 'shipped', read: (record) => record.shipped }
				])
			],
			observedStatuses: summarizeStatuses(input.salesOrderRecords, input.salesOrderStatuses),
			usableData: [
				'Sales order headers expose reference, customer, status, and date fields.',
				'Sales order lines expose quantity, allocated, shipped, line-level due date, and part reference.',
				'Outstanding/open filtering is available on the list endpoints.'
			],
			missingData: input.salesOrderLineRecords.some(
				(record) => !record.target_date && !record.order_detail?.target_date
			)
				? ['Some sales order lines have no reliable due date without fallback assumptions.']
				: [],
			ambiguousData: [
				'Active/open sales-order statuses depend on InvenTree status configuration and are normalized heuristically from status labels.'
			],
			assumptions: ['Line due date uses line target date first, then order target date if present.']
		},
		buildOrders: {
			endpoints: ['/api/build/', '/api/build/status/'],
			totalRawRecords: input.buildRecords.length,
			totalNormalizedRecords: input.normalizedBuildOrders.length,
			fields: summarizeFields(input.buildRecords, [
				{ name: 'start_date', read: (record) => record.start_date },
				{ name: 'target_date', read: (record) => record.target_date },
				{ name: 'completion_date', read: (record) => record.completion_date },
				{ name: 'completed', read: (record) => record.completed },
				{ name: 'sales_order', read: (record) => record.sales_order }
			]),
			observedStatuses: summarizeStatuses(input.buildRecords, input.buildStatuses),
			usableData: [
				'Build orders expose part, quantity, completed quantity, target date, and linked sales order.',
				'Outstanding/open filtering is available for current committed builds.'
			],
			missingData: [],
			ambiguousData: [
				'Released vs in-progress semantics depend on status configuration and status-text labeling.'
			],
			assumptions: ['Build status normalization uses known numeric codes plus status labels.']
		},
		purchaseOrders: {
			endpoints: ['/api/order/po/', '/api/order/po-line/', '/api/order/po/status/'],
			totalRawRecords: input.purchaseOrderRecords.length + input.purchaseOrderLineRecords.length,
			totalNormalizedRecords: input.normalizedPurchaseOrders.length,
			fields: [
				...summarizeFields(input.purchaseOrderRecords, [
					{ name: 'target_date', read: (record) => record.target_date },
					{ name: 'complete_date', read: (record) => record.complete_date },
					{ name: 'supplier', read: (record) => record.supplier }
				]),
				...summarizeFields(input.purchaseOrderLineRecords, [
					{ name: 'internal_part', read: (record) => record.internal_part },
					{ name: 'part', read: (record) => record.part },
					{ name: 'target_date', read: (record) => record.target_date },
					{ name: 'received', read: (record) => record.received }
				])
			],
			observedStatuses: summarizeStatuses(input.purchaseOrderRecords, input.purchaseOrderStatuses),
			usableData: [
				'Purchase order lines expose ordered quantity, received quantity, internal part, supplier part, and target date.',
				'Outstanding/pending filtering is available for current committed purchases.'
			],
			missingData: input.purchaseOrderLineRecords.some((record) => !record.internal_part)
				? ['Some purchase order lines do not expose internal part references cleanly.']
				: [],
			ambiguousData: [
				'Expected receipt reliability depends on whether target_date is maintained at line level in the live dataset.'
			],
			assumptions: ['Outstanding quantity is calculated as ordered quantity minus received quantity.']
		},
		stock: {
			endpoints: ['/api/stock/'],
			totalRawRecords: input.stockRecords.length,
			totalNormalizedRecords: input.normalizedStockPositions.length,
			fields: summarizeFields(input.stockRecords, [
				{ name: 'location', read: (record) => record.location },
				{ name: 'allocated', read: (record) => record.allocated },
				{ name: 'supplier_part', read: (record) => record.supplier_part },
				{ name: 'purchase_order', read: (record) => record.purchase_order },
				{ name: 'sales_order', read: (record) => record.sales_order }
			]),
			observedStatuses: [],
			usableData: [
				'Stock items expose part, location, quantity, allocated quantity, and committed order references.',
				'Available quantity can be derived as quantity minus allocated quantity.'
			],
			missingData: [],
			ambiguousData: [
				'Allocated quantity is visible, but reservation semantics should be validated against live usage conventions.'
			],
			assumptions: [
				'Stock as-of date uses stocktake date first, then updated timestamp, then loader snapshot date.'
			]
		},
		bom: {
			endpoints: ['/api/bom/', '/api/part/'],
			totalRawRecords: input.normalizedBoms.reduce((sum, bom) => sum + bom.lines.length, 0),
			totalNormalizedRecords: input.normalizedBoms.length,
			fields: summarizeFields(input.normalizedBoms.flatMap((bom) => bom.lines), [
				{ name: 'quantityPer', read: (record) => record.quantityPer },
				{ name: 'scrapFactor', read: (record) => record.scrapFactor },
				{ name: 'substitutePartIds', read: (record) => record.substitutePartIds }
			]),
			observedStatuses: [],
			usableData: [
				'BOM lines expose parent, component, quantity, attrition, setup quantity, and substitute references.'
			],
			missingData: [],
			ambiguousData: ['Variant and revision handling may require extra filtering in later slices.'],
			assumptions: [
				'All BOM lines are normalized as current committed structure without revision-specific filtering.'
			]
		},
		suppliers: {
			endpoints: ['/api/company/part/', '/api/parameter/', '/api/parameter/template/'],
			totalRawRecords: input.supplierPartRecords.length + input.parameterRecords.length,
			totalNormalizedRecords: input.normalizedSupplierParts.length + input.normalizedLeadTimes.length,
			fields: [
				...summarizeFields(input.supplierPartRecords, [
					{ name: 'SKU', read: (record) => record.SKU },
					{ name: 'pack_quantity_native', read: (record) => record.pack_quantity_native },
					{ name: 'note', read: (record) => record.note }
				]),
				...summarizeFields(input.parameterRecords, [
					{ name: 'template_detail.name', read: (record) => record.template_detail.name },
					{ name: 'data_numeric', read: (record) => record.data_numeric },
					{ name: 'data', read: (record) => record.data }
				])
			],
			observedStatuses: [],
			usableData: [
				'Supplier parts expose supplier linkage, internal part linkage, SKU/MPN, packaging, and pack quantity.',
				'Supplier-part parameters can be inspected for lead-time-like templates and values.'
			],
			missingData: input.normalizedLeadTimes.some((leadTime) => leadTime.leadTimeDays === null)
				? ['Some supplier parts do not expose a parseable lead time.']
				: [],
			ambiguousData: [
				'Lead time is not a first-class supplier-part field in the inspected schema and may be parameter-driven or note-driven.',
				'Parameter template support for supplier parts is schema-ambiguous because template model_type enums do not list supplier parts explicitly.',
				...(input.supplierPartFilterFallbackApplied
					? [
							'Part-filtered supplier-part reads were rejected in at least one validated environment, so local fallback filtering may be required.'
						]
					: []),
				...(input.parameterTemplateReadFailed
					? [
							'Parameter-template discovery for supplier parts did not complete cleanly, so template availability should not be assumed.'
						]
					: [])
			],
			assumptions: [
				'Lead-time extraction prefers supplier-part parameters with lead-time-like template names, then falls back to simple note parsing.',
				'Ambiguous supplier-part lead times are retained as issues and are not promoted to planning-ready numeric days.'
			]
		},
		issues: input.issues
	};
}
