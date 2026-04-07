import type { BOM } from '$lib/domain/inventory/bom';
import type { Part } from '$lib/domain/inventory/part';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import { normalizeBomLines, normalizeBoms } from '$lib/normalizers/bom';
import { normalizeBuildOrders } from '$lib/normalizers/build-orders';
import { extractSupplierLeadTimes } from '$lib/normalizers/lead-times';
import type { NormalizationIssue } from '$lib/normalizers/common';
import { normalizeParts } from '$lib/normalizers/parts';
import { normalizePurchaseOrders } from '$lib/normalizers/purchase-orders';
import { normalizeSalesOrders } from '$lib/normalizers/sales-orders';
import { normalizeStockItems } from '$lib/normalizers/stock';
import { normalizeSupplierParts } from '$lib/normalizers/supplier-parts';
import { loadInvenTreeConnectionConfig } from '$lib/server/inventree-config';
import { listBomItemsRaw } from '$lib/services/inventree/bom';
import { listBuildOrdersRaw, listBuildStatusesRaw } from '$lib/services/inventree/builds';
import { validateInvenTreeConnection } from '$lib/services/inventree/auth';
import {
	createInvenTreeClient,
	InvenTreeClientError,
	type InvenTreeClient
} from '$lib/services/inventree/client';
import {
	listPurchaseOrderLinesRaw,
	listPurchaseOrdersRaw,
	listPurchaseOrderStatusesRaw,
	listSalesOrderLinesRaw,
	listSalesOrderStatusesRaw,
	listSalesOrdersRaw
} from '$lib/services/inventree/orders';
import { listParametersRaw, listParameterTemplatesRaw } from '$lib/services/inventree/parameters';
import { listPartsRaw } from '$lib/services/inventree/parts';
import { listStockItemsRaw } from '$lib/services/inventree/stock';
import { listSupplierPartsRaw } from '$lib/services/inventree/suppliers';
import {
	buildCommittedFoundationCapabilityReport,
	type CommittedFoundationCapabilityReport
} from '$lib/services/inventree/capability-audit';
import type {
	InvenTreeAuthState
} from '$lib/services/inventree/auth';

export interface LoadCommittedFoundationOptions {
	client?: InvenTreeClient;
	partIds?: number[];
	bomParentPartIds?: number[];
	includeClosedOrders?: boolean;
	includeCompletedBuilds?: boolean;
	includeInactiveParts?: boolean;
}

export interface CommittedDataFoundation {
	generatedAt: string;
	auth: InvenTreeAuthState;
	salesOrders: SalesOrder[];
	buildOrders: BuildOrder[];
	purchaseOrders: PurchaseOrder[];
	stockPositions: StockPosition[];
	parts: Part[];
	boms: BOM[];
	supplierParts: SupplierPart[];
	leadTimes: LeadTimeInfo[];
	issues: NormalizationIssue[];
	capabilityReport: CommittedFoundationCapabilityReport;
}

function collectPartIds(...groups: Array<Array<number | null | undefined>>): number[] {
	return [...new Set(groups.flat().filter((value): value is number => typeof value === 'number'))];
}

async function loadSupplierPartsForCommittedParts(
	client: InvenTreeClient,
	partIds: number[]
) {
	if (!partIds.length) {
		return {
			supplierParts: await listSupplierPartsRaw(client, {
				activeOnly: true
			}),
			fallbackApplied: false
		};
	}

	try {
		return {
			supplierParts: await listSupplierPartsRaw(client, {
				partIds,
				activeOnly: true
			}),
			fallbackApplied: false
		};
	} catch (error) {
		if (!(error instanceof InvenTreeClientError) || error.status !== 400) {
			throw error;
		}

		const allSupplierParts = await listSupplierPartsRaw(client, {
			activeOnly: true
		});

		return {
			supplierParts: allSupplierParts.filter((supplierPart) => partIds.includes(supplierPart.part)),
			fallbackApplied: true
		};
	}
}

export async function loadCommittedFoundation(
	options: LoadCommittedFoundationOptions = {}
): Promise<CommittedDataFoundation> {
	const client =
		options.client ?? createInvenTreeClient(loadInvenTreeConnectionConfig());
	const generatedAt = new Date().toISOString();
	const auth = await validateInvenTreeConnection(client);

	const [
		salesOrderRecords,
		salesOrderLineRecords,
		salesOrderStatuses,
		buildRecords,
		buildStatuses,
		purchaseOrderRecords,
		purchaseOrderLineRecords,
		purchaseOrderStatuses,
		stockRecords
	] = await Promise.all([
		listSalesOrdersRaw(client, { includeClosed: options.includeClosedOrders, partIds: options.partIds }),
		listSalesOrderLinesRaw(client, {
			partIds: options.partIds,
			includeClosed: options.includeClosedOrders
		}),
		listSalesOrderStatusesRaw(client),
		listBuildOrdersRaw(client, {
			partIds: options.partIds,
			includeCompleted: options.includeCompletedBuilds
		}),
		listBuildStatusesRaw(client),
		listPurchaseOrdersRaw(client, { includeClosed: options.includeClosedOrders, partIds: options.partIds }),
		listPurchaseOrderLinesRaw(client, {
			partIds: options.partIds,
			includeClosed: options.includeClosedOrders
		}),
		listPurchaseOrderStatusesRaw(client),
		listStockItemsRaw(client, { partIds: options.partIds })
	]);

	const committedPartIds = collectPartIds(
		options.partIds ?? [],
		salesOrderLineRecords.map((record) => record.part),
		buildRecords.map((record) => record.part),
		purchaseOrderLineRecords.map((record) => record.internal_part),
		stockRecords.map((record) => record.part)
	);

	const bomParentPartIds =
		options.bomParentPartIds?.length
			? options.bomParentPartIds
			: collectPartIds(
					salesOrderLineRecords.map((record) => record.part),
					buildRecords.map((record) => record.part)
				);

	const bomRecords = bomParentPartIds.length
		? await listBomItemsRaw(client, { parentPartIds: bomParentPartIds })
		: [];
	const bomComponentPartIds = bomRecords.map((record) => record.sub_part);
	const supplierPartScopeIds = collectPartIds(committedPartIds, bomComponentPartIds);

	// Always load all finished goods (assembly + saleable) so the focus selector shows
	// every plannable part even when it has no open orders or BOM yet.
	// Merge with committed scope parts (BOM components, stock parts, etc.).
	const partScopeIds = [...new Set([...committedPartIds, ...bomComponentPartIds])];
	const [finishedGoodRecords, scopedPartRecords] = await Promise.all([
		listPartsRaw(client, { assembly: true, saleable: true, includeInactive: options.includeInactiveParts }),
		partScopeIds.length
			? listPartsRaw(client, { partIds: partScopeIds, includeInactive: options.includeInactiveParts })
			: Promise.resolve([] as Awaited<ReturnType<typeof listPartsRaw>>)
	]);
	const seenPartPks = new Set<number>();
	const parts = [...finishedGoodRecords, ...scopedPartRecords].filter((record) => {
		if (seenPartPks.has(record.pk)) return false;
		seenPartPks.add(record.pk);
		return true;
	});
	const normalizedParts = normalizeParts(parts);

	const supplierPartResult = await loadSupplierPartsForCommittedParts(client, supplierPartScopeIds);
	const supplierPartRecords = supplierPartResult.supplierParts;

	const parameterRecords = await listParametersRaw(client, {
		modelType: 'company.supplierpart',
		modelIds: supplierPartRecords.map((record) => record.pk)
	});

	let parameterTemplateReadFailed = false;

	try {
		await listParameterTemplatesRaw(client, {
			modelType: 'company.supplierpart'
		});
	} catch {
		parameterTemplateReadFailed = true;
	}
	const normalizedSalesOrders = normalizeSalesOrders(
		salesOrderRecords,
		salesOrderLineRecords,
		salesOrderStatuses
	);
	const normalizedBuildOrders = normalizeBuildOrders(buildRecords, buildStatuses);
	const normalizedPurchaseOrders = normalizePurchaseOrders(
		purchaseOrderRecords,
		purchaseOrderLineRecords,
		purchaseOrderStatuses
	);
	const normalizedStock = normalizeStockItems(stockRecords, { snapshotDate: generatedAt });
	const normalizedBomLines = normalizeBomLines(bomRecords);
	const normalizedBoms = normalizeBoms(normalizedBomLines.items);
	const normalizedSupplierParts = normalizeSupplierParts(supplierPartRecords);
	const normalizedLeadTimes = extractSupplierLeadTimes(supplierPartRecords, parameterRecords);

	const issues = [
		...(supplierPartResult.fallbackApplied
			? [
					{
						scope: 'supplier-parts' as const,
						severity: 'warning' as const,
						message:
							'Supplier-part endpoint rejected part-filtered reads; active supplier parts were loaded broadly and filtered locally.',
						recordType: 'supplier-part',
						recordId: 0
					}
				]
			: []),
		...(parameterTemplateReadFailed
			? [
					{
						scope: 'supplier-parts' as const,
						severity: 'warning' as const,
						message:
							'Parameter-template discovery for supplier parts failed; lead-time extraction remains based on parameter values and notes only.',
						recordType: 'parameter-template',
						recordId: 0
					}
				]
			: []),
		...normalizedParts.issues,
		...normalizedSalesOrders.issues,
		...normalizedBuildOrders.issues,
		...normalizedPurchaseOrders.issues,
		...normalizedStock.issues,
		...normalizedBomLines.issues,
		...normalizedSupplierParts.issues,
		...normalizedLeadTimes.issues
	];

	const capabilityReport = buildCommittedFoundationCapabilityReport({
		generatedAt,
		salesOrderRecords,
		salesOrderLineRecords,
		salesOrderStatuses,
		normalizedSalesOrders: normalizedSalesOrders.items,
		buildRecords,
		buildStatuses,
		normalizedBuildOrders: normalizedBuildOrders.items,
		purchaseOrderRecords,
		purchaseOrderLineRecords,
		purchaseOrderStatuses,
		normalizedPurchaseOrders: normalizedPurchaseOrders.items,
		stockRecords,
		normalizedStockPositions: normalizedStock.items,
		normalizedParts: normalizedParts.items,
		normalizedBoms,
		supplierPartRecords,
		parameterRecords,
		normalizedSupplierParts: normalizedSupplierParts.items,
		normalizedLeadTimes: normalizedLeadTimes.items,
		supplierPartFilterFallbackApplied: supplierPartResult.fallbackApplied,
		parameterTemplateReadFailed,
		issues
	});

	return {
		generatedAt,
		auth,
		salesOrders: normalizedSalesOrders.items,
		buildOrders: normalizedBuildOrders.items,
		purchaseOrders: normalizedPurchaseOrders.items,
		stockPositions: normalizedStock.items,
		parts: normalizedParts.items,
		boms: normalizedBoms,
		supplierParts: normalizedSupplierParts.items,
		leadTimes: normalizedLeadTimes.items,
		issues,
		capabilityReport
	};
}
