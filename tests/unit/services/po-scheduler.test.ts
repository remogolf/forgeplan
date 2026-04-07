import { describe, expect, it } from 'vitest';
import type { Part } from '$lib/domain/inventory/part';
import type { ComponentPlan } from '$lib/domain/planning/component-plan';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import { schedulePurchaseOrders } from '$lib/services/planning/po-scheduler';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';

const parts: Part[] = [
	{
		id: 'part:comp-a',
		sku: 'COMP-A',
		name: 'Component A',
		type: 'component',
		procurementType: 'purchase',
		defaultUom: 'ea',
		defaultSupplierPartId: 'supplier-part:comp-a',
		defaultSupplierId: 'supplier:main'
	}
];

const componentPlans: ComponentPlan[] = [
	{
		scenarioId: baselineScenarioSeed.scenario.id,
		componentPartId: 'part:comp-a',
		lines: [
			{
				id: 'component-plan:part:comp-a:2026-W16',
				componentPartId: 'part:comp-a',
				parentPartId: 'part:fg-1000',
				bucketKey: '2026-W16',
				startDate: '2026-04-13',
				endDate: '2026-04-19',
				grossDemand: 20,
				openingStock: 5,
				incomingCommittedSupply: 0,
				shortage: 12,
				requiredPurchaseQuantity: 20,
				closingStock: 0,
				requiredDate: '2026-04-19',
				netAvailabilityStatus: 'short',
				sourceBuildOrderIds: ['bo-plan:1'],
				relatedSalesOrderIds: ['so:1002'],
				relatedPurchaseOrderIds: [],
				sourceBucketKey: '2026-W16'
			}
		]
	}
];

describe('schedulePurchaseOrders', () => {
	it('calculates required receipt and release dates from supplier lead time', () => {
		const supplierParts: SupplierPart[] = [
			{
				id: 'supplier-part:comp-a',
				inventreeId: 1,
				partId: 'part:comp-a',
				supplierId: 'supplier:main',
				supplierName: 'Main Supplier',
				sku: 'COMP-A-SUP',
				isActive: true,
				sourceTrace: {
					system: 'inventree',
					recordType: 'supplier-part',
					recordId: 1
				}
			}
		];
		const leadTimes: LeadTimeInfo[] = [
			{
				id: 'lead-time:1',
				partId: 'part:comp-a',
				supplierPartId: 'supplier-part:comp-a',
				supplierId: 'supplier:main',
				leadTimeDays: 7,
				sourceType: 'supplier-part-parameter',
				isValid: true,
				isAmbiguous: false,
				sourceTrace: {
					system: 'inventree',
					recordType: 'parameter',
					recordId: 1
				}
			}
		];

		const result = schedulePurchaseOrders({
			scenario: baselineScenarioSeed.scenario,
			componentPlans,
			parts,
			supplierParts,
			leadTimes
		});

		expect(result.purchasePlans[0].recommendations[0]).toMatchObject({
			shortageQuantity: 12,
			requiredReceiptDate: '2026-04-19',
			orderReleaseDate: '2026-04-12',
			projectedReceiptDate: '2026-04-19',
			quantity: 20,
			feasibilityStatus: 'feasible',
			quantityRuleApplications: [
				{
					code: 'minimum-order-quantity',
					configuredValue: 20,
					inputQuantity: 12,
					outputQuantity: 20
				}
			]
		});
	});

	it('flags missing lead time and late release dates explicitly', () => {
		const supplierParts: SupplierPart[] = [
			{
				id: 'supplier-part:comp-a',
				inventreeId: 1,
				partId: 'part:comp-a',
				supplierId: 'supplier:main',
				supplierName: 'Main Supplier',
				sku: 'COMP-A-SUP',
				isActive: true,
				sourceTrace: {
					system: 'inventree',
					recordType: 'supplier-part',
					recordId: 1
				}
			}
		];
		const missingLeadTime = schedulePurchaseOrders({
			scenario: baselineScenarioSeed.scenario,
			componentPlans,
			parts,
			supplierParts,
			leadTimes: []
		});

		expect(missingLeadTime.purchasePlans[0].recommendations[0]).toMatchObject({
			feasibilityStatus: 'infeasible',
			delayReason: 'missing-supplier-lead-time'
		});

		const lateRelease = schedulePurchaseOrders({
			scenario: {
				...baselineScenarioSeed.scenario,
				horizon: {
					...baselineScenarioSeed.scenario.horizon,
					startDate: '2026-04-15'
				}
			},
			componentPlans,
			parts,
			supplierParts,
			leadTimes: [
				{
					id: 'lead-time:1',
					partId: 'part:comp-a',
					supplierPartId: 'supplier-part:comp-a',
					supplierId: 'supplier:main',
					leadTimeDays: 7,
					sourceType: 'supplier-part-parameter',
					isValid: true,
					isAmbiguous: false,
					sourceTrace: {
						system: 'inventree',
						recordType: 'parameter',
						recordId: 1
					}
				}
			]
		});

		expect(lateRelease.purchasePlans[0].recommendations[0]).toMatchObject({
			feasibilityStatus: 'at-risk',
			delayReason: 'supplier-lead-time',
			delayReasons: ['supplier-lead-time', 'late-po-release'],
			projectedReceiptDate: '2026-04-22'
		});
	});

	it('applies lot-size and order-multiple rules transparently when quantity shaping is needed', () => {
		const supplierParts: SupplierPart[] = [
			{
				id: 'supplier-part:comp-a',
				inventreeId: 1,
				partId: 'part:comp-a',
				supplierId: 'supplier:main',
				supplierName: 'Main Supplier',
				sku: 'COMP-A-SUP',
				isActive: true,
				sourceTrace: {
					system: 'inventree',
					recordType: 'supplier-part',
					recordId: 1
				}
			}
		];
		const result = schedulePurchaseOrders({
			scenario: {
				...baselineScenarioSeed.scenario,
				quantityRules: [
					{
						partId: 'part:comp-a',
						minimumOrderQuantity: null,
						orderMultiple: 4,
						lotSize: 6
					}
				]
			},
			componentPlans,
			parts,
			supplierParts,
			leadTimes: [
				{
					id: 'lead-time:1',
					partId: 'part:comp-a',
					supplierPartId: 'supplier-part:comp-a',
					supplierId: 'supplier:main',
					leadTimeDays: 7,
					sourceType: 'supplier-part-parameter',
					isValid: true,
					isAmbiguous: false,
					sourceTrace: {
						system: 'inventree',
						recordType: 'parameter',
						recordId: 1
					}
				}
			]
		});

		expect(result.purchasePlans[0].recommendations[0]).toMatchObject({
			shortageQuantity: 12,
			quantity: 20,
			quantityRuleApplications: []
		});

		const rounded = schedulePurchaseOrders({
			scenario: {
				...baselineScenarioSeed.scenario,
				quantityRules: [
					{
						partId: 'part:comp-a',
						minimumOrderQuantity: null,
						orderMultiple: 5,
						lotSize: 8
					}
				]
			},
			componentPlans: [
				{
					...componentPlans[0],
					lines: [{ ...componentPlans[0].lines[0], shortage: 13, requiredPurchaseQuantity: 20 }]
				}
			],
			parts,
			supplierParts,
			leadTimes: [
				{
					id: 'lead-time:1',
					partId: 'part:comp-a',
					supplierPartId: 'supplier-part:comp-a',
					supplierId: 'supplier:main',
					leadTimeDays: 7,
					sourceType: 'supplier-part-parameter',
					isValid: true,
					isAmbiguous: false,
					sourceTrace: {
						system: 'inventree',
						recordType: 'parameter',
						recordId: 1
					}
				}
			]
		});

		expect(rounded.purchasePlans[0].recommendations[0]).toMatchObject({
			shortageQuantity: 13,
			quantity: 20,
			quantityRuleApplications: [
				{
					code: 'lot-size',
					configuredValue: 8,
					inputQuantity: 13,
					outputQuantity: 16
				},
				{
					code: 'order-multiple',
					configuredValue: 5,
					inputQuantity: 16,
					outputQuantity: 20
				}
			]
		});
	});
});
