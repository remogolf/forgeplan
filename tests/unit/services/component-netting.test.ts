import { describe, expect, it } from 'vitest';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { ComponentDemand } from '$lib/domain/planning/component-demand';
import { netComponentSupply } from '$lib/services/planning/component-netting';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';

describe('netComponentSupply', () => {
	it('consumes opening stock first, then committed inbound supply, and preserves late coverage traceability', () => {
		const componentDemands: ComponentDemand[] = [
			{
				id: 'component-demand:1',
				scenarioId: baselineScenarioSeed.scenario.id,
				componentPartId: 'part:comp-a',
				parentPartId: 'part:fg-1000',
				sourceType: 'planned-build-order',
				sourceBuildOrderId: 'bo-plan:1',
				requiredDate: '2026-04-06',
				requiredBucketKey: '2026-W15',
				demandQuantity: 20,
				relatedSalesOrderIds: ['so:1001']
			},
			{
				id: 'component-demand:2',
				scenarioId: baselineScenarioSeed.scenario.id,
				componentPartId: 'part:comp-a',
				parentPartId: 'part:fg-1000',
				sourceType: 'planned-build-order',
				sourceBuildOrderId: 'bo-plan:2',
				requiredDate: '2026-04-13',
				requiredBucketKey: '2026-W16',
				demandQuantity: 20,
				relatedSalesOrderIds: ['so:1002']
			}
		];
		const stockPositions: StockPosition[] = [
			{
				id: 'stock:comp-a',
				partId: 'part:comp-a',
				quantityOnHand: 25,
				quantityAllocated: 0,
				quantityAvailable: 25,
				asOfDate: '2026-04-01',
				sourceLayer: 'committed-plan'
			}
		];
		const incomingPurchaseOrders: PurchaseOrder[] = [
			{
				id: 'po:1',
				orderNumber: 'PO-1',
				supplierId: 'supplier:main',
				status: 'placed',
				lines: [
					{
						id: 'po-line:1',
						partId: 'part:comp-a',
						quantity: 15,
						outstandingQuantity: 15,
						requiredReceiptDate: '2026-04-14'
					}
				],
				sourceLayer: 'committed-plan'
			}
		];

		const result = netComponentSupply({
			scenario: baselineScenarioSeed.scenario,
			componentDemands,
			stockPositions,
			incomingPurchaseOrders
		});

		expect(result.demandCoverage).toHaveLength(2);
		expect(result.demandCoverage[0]).toMatchObject({
			quantityCoveredOnTime: 20,
			shortageQuantity: 0,
			coverageStatus: 'covered-on-time'
		});
		expect(result.demandCoverage[1]).toMatchObject({
			quantityCoveredOnTime: 5,
			shortageQuantity: 15,
			earliestCoverageDate: '2026-04-14',
			coverageStatus: 'covered-late'
		});
		expect(result.componentPlans[0].lines.find((line) => line.bucketKey === '2026-W16')).toMatchObject({
			openingStock: 5,
			incomingCommittedSupply: 15,
			grossDemand: 20,
			shortage: 0,
			closingStock: 0
		});
	});

	it('ignores invalid negative stock and inbound quantities instead of creating false supply', () => {		const result = netComponentSupply({
			scenario: baselineScenarioSeed.scenario,
			componentDemands: [
				{
					id: 'component-demand:negative-check',
					scenarioId: baselineScenarioSeed.scenario.id,
					componentPartId: 'part:comp-a',
					parentPartId: 'part:fg-1000',
					sourceType: 'planned-build-order',
					sourceBuildOrderId: 'bo-plan:negative-check',
					requiredDate: '2026-04-06',
					requiredBucketKey: '2026-W15',
					demandQuantity: 5,
					relatedSalesOrderIds: []
				}
			],
			stockPositions: [
				{
					id: 'stock:comp-a',
					partId: 'part:comp-a',
					quantityOnHand: -10,
					quantityAllocated: 0,
					quantityAvailable: -10,
					asOfDate: '2026-04-01',
					sourceLayer: 'committed-plan'
				}
			],
			incomingPurchaseOrders: [
				{
					id: 'po:negative',
					orderNumber: 'PO-NEG',
					supplierId: 'supplier:main',
					status: 'placed',
					lines: [
						{
							id: 'po-line:negative',
							partId: 'part:comp-a',
							quantity: -7,
							outstandingQuantity: -7,
							requiredReceiptDate: '2026-04-06'
						}
					],
					sourceLayer: 'committed-plan'
				}
			]
		});

		expect(result.componentPlans[0].lines[0]).toMatchObject({
			openingStock: 0,
			incomingCommittedSupply: 0,
			shortage: 5
		});
	});

	it('does not generate purchase quantity when shortage is zero, even when MOQ is set', () => {
		const scenario = {
			...baselineScenarioSeed.scenario,
			quantityRules: [{ partId: 'part:comp-a', minimumOrderQuantity: 50 }]
		};

		// Stock (25) exceeds demand (10) → rawShortage=0; MOQ must not inflate to 50.
		const result = netComponentSupply({
			scenario,
			componentDemands: [
				{
					id: 'component-demand:moq-zero-test',
					scenarioId: scenario.id,
					componentPartId: 'part:comp-a',
					parentPartId: 'part:fg-1000',
					sourceType: 'planned-build-order',
					sourceBuildOrderId: 'bo-plan:1',
					requiredDate: '2026-04-06',
					requiredBucketKey: '2026-W15',
					demandQuantity: 10,
					relatedSalesOrderIds: []
				}
			],
			stockPositions: [
				{
					id: 'stock:comp-a',
					partId: 'part:comp-a',
					quantityOnHand: 25,
					quantityAllocated: 0,
					quantityAvailable: 25,
					asOfDate: '2026-04-01',
					sourceLayer: 'committed-plan'
				}
			],
			incomingPurchaseOrders: []
		});

		const line = result.componentPlans[0].lines.find((l) => l.bucketKey === '2026-W15');
		expect(line?.shortage).toBe(0);
		expect(line?.requiredPurchaseQuantity).toBe(0);
	});
});
