import { describe, expect, it } from 'vitest';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { PurchaseOrder } from '$lib/domain/orders/purchase-order';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { BOPlan } from '$lib/domain/planning/bo-plan';
import type { ComponentDemand, ComponentDemandCoverage } from '$lib/domain/planning/component-demand';
import type { DemandTimeline } from '$lib/domain/planning/demand';
import type { FGPlan } from '$lib/domain/planning/fg-plan';
import type { POPlan } from '$lib/domain/planning/po-plan';
import type { Scenario } from '$lib/domain/planning/scenario';
import { runFeasibilityPass } from '$lib/services/planning/feasibility-pass';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';

describe('runFeasibilityPass', () => {
	it('pushes BO and SO dates when planned material arrives after the BO start date', () => {
		const salesOrders: SalesOrder[] = [
			{
				id: 'so:1002',
				orderNumber: 'SO-1002',
				status: 'open',
				sourceLayer: 'committed-plan',
				lines: [
					{
						id: 'so-line:1002:1',
						partId: 'part:fg-1000',
						quantity: 5,
						dueDate: '2026-04-19'
					}
				]
			}
		];
		const demandTimelines: DemandTimeline[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				granularity: 'week',
				layers: ['committed-plan', 'scenario-plan'],
				buckets: [
					{
						bucket: baselineScenarioSeed.scenario.projectionBuckets[1],
						committedSalesOrderDemand: 5,
						projectedSalesOrderDemand: 0,
						totalDemand: 5
					}
				],
				signals: [
					{
						id: 'demand:committed:so-line:1002:1',
						scenarioId: baselineScenarioSeed.scenario.id,
						partId: 'part:fg-1000',
						bucketKey: '2026-W16',
						requiredDate: '2026-04-19',
						quantity: 5,
						layer: 'committed-plan',
						sourceType: 'committed-sales-order-line',
						sourceId: 'so-line:1002:1',
						label: 'SO-1002',
						salesOrderId: 'so:1002',
						salesOrderLineId: 'so-line:1002:1'
					}
				]
			}
		];
		const fgPlans: FGPlan[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				buckets: [
					{
						partId: 'part:fg-1000',
						bucketKey: '2026-W16',
						startDate: '2026-04-13',
						endDate: '2026-04-19',
						openingStock: 0,
						incomingSupply: 0,
						availableBeforeDemand: 0,
						committedDemand: 5,
						projectedDemand: 0,
						demand: 5,
						shortage: 5,
						requiredBuildQuantity: 5,
						closingStock: 0,
						coverageStatus: 'short',
						supplyRiskReasons: [],
						sourceBuildOrderIds: [],
						overdueIncomingSupply: 0,
						overdueSourceBuildOrderIds: [],
						relatedDemandSignalIds: ['demand:committed:so-line:1002:1'],
						relatedSalesOrderIds: ['so:1002']
					}
				]
			}
		];
		const buildPlans: BOPlan[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				recommendations: [
					{
						id: 'bo-plan:fg-1000:2026-W16',
						partId: 'part:fg-1000',
						requestedQuantity: 5,
						requestedFinishDate: '2026-04-19',
						capacityPlannedStartDate: '2026-04-13',
						capacityPlannedFinishDate: '2026-04-19',
						plannedStartDate: '2026-04-13',
						plannedFinishDate: '2026-04-19',
						capacityStatus: 'within-capacity',
						feasibilityStatus: 'feasible',
						delayReason: null,
						delayReasons: [],
						materialFeasible: true,
						earliestMaterialReadyDate: '2026-04-13',
						materialDelayReason: null,
						blockingComponentPartIds: [],
						relatedPurchaseRecommendationIds: [],
						sourceDemandBucketKey: '2026-W16',
						consumedDemandBucketKeys: ['2026-W16'],
						relatedSalesOrderIds: ['so:1002'],
						allocations: []
					}
				]
			}
		];
		const componentDemands: ComponentDemand[] = [
			{
				id: 'component-demand:1',
				scenarioId: baselineScenarioSeed.scenario.id,
				componentPartId: 'part:comp-a',
				parentPartId: 'part:fg-1000',
				sourceType: 'planned-build-order',
				sourceBuildOrderId: 'bo-plan:fg-1000:2026-W16',
				requiredDate: '2026-04-13',
				requiredBucketKey: '2026-W16',
				demandQuantity: 10,
				relatedSalesOrderIds: ['so:1002']
			}
		];
		const componentCoverage: ComponentDemandCoverage[] = [
			{
				id: 'component-coverage:1',
				scenarioId: baselineScenarioSeed.scenario.id,
				componentPartId: 'part:comp-a',
				parentPartId: 'part:fg-1000',
				sourceBuildOrderId: 'bo-plan:fg-1000:2026-W16',
				requiredDate: '2026-04-13',
				requiredBucketKey: '2026-W16',
				demandQuantity: 10,
				quantityCoveredOnTime: 0,
				shortageQuantity: 10,
				earliestCoverageDate: null,
				coverageStatus: 'short',
				consumedSupplyReferenceIds: [],
				relatedSalesOrderIds: ['so:1002']
			}
		];
		const purchasePlans: POPlan[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:comp-a',
				recommendations: [
					{
						id: 'po-plan:part:comp-a:2026-W16',
						partId: 'part:comp-a',
						supplierPartId: 'supplier-part:comp-a',
						supplierId: 'supplier:main',
						supplierName: 'Main Supplier',
						shortageQuantity: 10,
						quantity: 10,
						requiredReceiptDate: '2026-04-13',
						projectedReceiptDate: '2026-04-20',
						orderReleaseDate: '2026-04-06',
						supplierLeadTimeDays: 7,
						quantityRuleApplications: [],
						feasibilityStatus: 'at-risk',
						delayReason: 'supplier-lead-time',
						delayReasons: ['supplier-lead-time', 'late-po-release'],
						relatedBuildOrderIds: ['bo-plan:fg-1000:2026-W16'],
						relatedSalesOrderIds: ['so:1002'],
						sourceShortageBucketKeys: ['2026-W16']
					}
				]
			}
		];
		const stockPositions: StockPosition[] = [
			{
				id: 'stock:comp-a',
				partId: 'part:comp-a',
				quantityOnHand: 0,
				quantityAllocated: 0,
				quantityAvailable: 0,
				asOfDate: '2026-04-01',
				sourceLayer: 'committed-plan'
			}
		];
		const committedPurchaseOrders: PurchaseOrder[] = [];

		const result = runFeasibilityPass({
			scenario: baselineScenarioSeed.scenario,
			salesOrders,
			demandTimelines,
			fgPlans,
			buildPlans,
			purchasePlans,
			componentDemands,
			componentCoverage,
			stockPositions,
			committedPurchaseOrders
		});

		expect(result.adjustedBuildPlans[0].recommendations[0]).toMatchObject({
			plannedStartDate: '2026-04-27',
			plannedFinishDate: '2026-05-03',
			materialFeasible: true,
			materialDelayReason: 'supplier-lead-time'
		});
		expect(result.salesOrderImpact.items[0]).toMatchObject({
			feasibleDueDate: '2026-05-03',
			onTime: false,
			delayReason: 'bo-capacity-constraint',
			impactedByPurchaseRecommendationIds: ['po-plan:part:comp-a:2026-W16']
		});
		expect(result.salesOrderImpact.items[0].delayReasons).toContain('supplier-lead-time');
		expect(result.salesOrderImpact.items[0].delayReasons).toContain('bo-capacity-constraint');
	});

	it('rechecks BO capacity after material delay before propagating SO impact', () => {
		const scenario: Scenario = {
			...baselineScenarioSeed.scenario,
			capacityAssumptions: [
				{
					resourceId: 'wc:assembly',
					resourceLabel: 'Assembly Cell',
					bucketKey: '2026-W17',
					availableUnits: 4
				},
				{
					resourceId: 'wc:assembly',
					resourceLabel: 'Assembly Cell',
					bucketKey: '2026-W18',
					availableUnits: 4
				}
			]
		};
		const salesOrders: SalesOrder[] = [
			{
				id: 'so:1002',
				orderNumber: 'SO-1002',
				status: 'open',
				sourceLayer: 'committed-plan',
				lines: [
					{
						id: 'so-line:1002:1',
						partId: 'part:fg-1000',
						quantity: 4,
						dueDate: '2026-04-26'
					}
				]
			}
		];
		const demandTimelines: DemandTimeline[] = [
			{
				scenarioId: scenario.id,
				partId: 'part:fg-1000',
				granularity: 'week',
				layers: ['committed-plan', 'scenario-plan'],
				buckets: [
					{
						bucket: scenario.projectionBuckets[2],
						committedSalesOrderDemand: 4,
						projectedSalesOrderDemand: 0,
						totalDemand: 4
					}
				],
				signals: [
					{
						id: 'demand:committed:so-line:1002:1',
						scenarioId: scenario.id,
						partId: 'part:fg-1000',
						bucketKey: '2026-W17',
						requiredDate: '2026-04-26',
						quantity: 4,
						layer: 'committed-plan',
						sourceType: 'committed-sales-order-line',
						sourceId: 'so-line:1002:1',
						label: 'SO-1002',
						salesOrderId: 'so:1002',
						salesOrderLineId: 'so-line:1002:1'
					}
				]
			}
		];
		const fgPlans: FGPlan[] = [
			{
				scenarioId: scenario.id,
				partId: 'part:fg-1000',
				buckets: [
					{
						partId: 'part:fg-1000',
						bucketKey: '2026-W17',
						startDate: '2026-04-20',
						endDate: '2026-04-26',
						openingStock: 0,
						incomingSupply: 0,
						availableBeforeDemand: 0,
						committedDemand: 4,
						projectedDemand: 0,
						demand: 4,
						shortage: 4,
						requiredBuildQuantity: 4,
						closingStock: 0,
						coverageStatus: 'short',
						supplyRiskReasons: [],
						sourceBuildOrderIds: [],
						overdueIncomingSupply: 0,
						overdueSourceBuildOrderIds: [],
						relatedDemandSignalIds: ['demand:committed:so-line:1002:1'],
						relatedSalesOrderIds: ['so:1002']
					}
				]
			}
		];
		const buildPlans: BOPlan[] = [
			{
				scenarioId: scenario.id,
				partId: 'part:fg-aux',
				recommendations: [
					{
						id: 'bo-plan:aaaux:2026-W17',
						partId: 'part:fg-aux',
						requestedQuantity: 4,
						requestedFinishDate: '2026-04-26',
						capacityPlannedStartDate: '2026-04-20',
						capacityPlannedFinishDate: '2026-04-26',
						plannedStartDate: '2026-04-20',
						plannedFinishDate: '2026-04-26',
						capacityStatus: 'within-capacity',
						feasibilityStatus: 'feasible',
						delayReason: null,
						delayReasons: [],
						materialFeasible: true,
						earliestMaterialReadyDate: '2026-04-20',
						materialDelayReason: null,
						blockingComponentPartIds: [],
						relatedPurchaseRecommendationIds: [],
						sourceDemandBucketKey: '2026-W17',
						consumedDemandBucketKeys: ['2026-W17'],
						relatedSalesOrderIds: [],
						allocations: [
							{
								resourceId: 'wc:assembly',
								bucketKey: '2026-W17',
								requestedQuantity: 4,
								allocatedQuantity: 4,
								status: 'within-capacity'
							}
						]
					}
				]
			},
			{
				scenarioId: scenario.id,
				partId: 'part:fg-1000',
				recommendations: [
					{
						id: 'bo-plan:fg-1000:2026-W17',
						partId: 'part:fg-1000',
						requestedQuantity: 4,
						requestedFinishDate: '2026-04-26',
						capacityPlannedStartDate: '2026-04-13',
						capacityPlannedFinishDate: '2026-04-19',
						plannedStartDate: '2026-04-13',
						plannedFinishDate: '2026-04-19',
						capacityStatus: 'within-capacity',
						feasibilityStatus: 'feasible',
						delayReason: null,
						delayReasons: [],
						materialFeasible: true,
						earliestMaterialReadyDate: '2026-04-13',
						materialDelayReason: null,
						blockingComponentPartIds: [],
						relatedPurchaseRecommendationIds: [],
						sourceDemandBucketKey: '2026-W17',
						consumedDemandBucketKeys: ['2026-W17'],
						relatedSalesOrderIds: ['so:1002'],
						allocations: [
							{
								resourceId: 'wc:assembly',
								bucketKey: '2026-W17',
								requestedQuantity: 4,
								allocatedQuantity: 4,
								status: 'within-capacity'
							}
						]
					}
				]
			}
		];
		const componentDemands: ComponentDemand[] = [
			{
				id: 'component-demand:1002',
				scenarioId: scenario.id,
				componentPartId: 'part:comp-a',
				parentPartId: 'part:fg-1000',
				sourceType: 'planned-build-order',
				sourceBuildOrderId: 'bo-plan:fg-1000:2026-W17',
				requiredDate: '2026-04-13',
				requiredBucketKey: '2026-W16',
				demandQuantity: 8,
				relatedSalesOrderIds: ['so:1002']
			}
		];
		const componentCoverage: ComponentDemandCoverage[] = [
			{
				id: 'component-coverage:1002',
				scenarioId: scenario.id,
				componentPartId: 'part:comp-a',
				parentPartId: 'part:fg-1000',
				sourceBuildOrderId: 'bo-plan:fg-1000:2026-W17',
				requiredDate: '2026-04-13',
				requiredBucketKey: '2026-W16',
				demandQuantity: 8,
				quantityCoveredOnTime: 0,
				shortageQuantity: 8,
				earliestCoverageDate: null,
				coverageStatus: 'short',
				consumedSupplyReferenceIds: [],
				relatedSalesOrderIds: ['so:1002']
			}
		];
		const purchasePlans: POPlan[] = [
			{
				scenarioId: scenario.id,
				partId: 'part:comp-a',
				recommendations: [
					{
						id: 'po-plan:part:comp-a:2026-W16',
						partId: 'part:comp-a',
						supplierPartId: 'supplier-part:comp-a',
						supplierId: 'supplier:main',
						supplierName: 'Main Supplier',
						shortageQuantity: 8,
						quantity: 8,
						requiredReceiptDate: '2026-04-13',
						projectedReceiptDate: '2026-04-20',
						orderReleaseDate: '2026-04-06',
						supplierLeadTimeDays: 7,
						quantityRuleApplications: [],
						feasibilityStatus: 'at-risk',
						delayReason: 'supplier-lead-time',
						delayReasons: ['supplier-lead-time', 'late-po-release'],
						relatedBuildOrderIds: ['bo-plan:fg-1000:2026-W17'],
						relatedSalesOrderIds: ['so:1002'],
						sourceShortageBucketKeys: ['2026-W16']
					}
				]
			}
		];
		const stockPositions: StockPosition[] = [
			{
				id: 'stock:comp-a',
				partId: 'part:comp-a',
				quantityOnHand: 0,
				quantityAllocated: 0,
				quantityAvailable: 0,
				asOfDate: '2026-04-01',
				sourceLayer: 'committed-plan'
			}
		];
		const committedPurchaseOrders: PurchaseOrder[] = [];

		const result = runFeasibilityPass({
			scenario,
			salesOrders,
			demandTimelines,
			fgPlans,
			buildPlans,
			purchasePlans,
			componentDemands,
			componentCoverage,
			stockPositions,
			committedPurchaseOrders
		});
		const delayedBuild = result.adjustedBuildPlans[1].recommendations[0];
		const delayedSalesOrder = result.salesOrderImpact.items.find((item) => item.salesOrderId === 'so:1002');

		expect(delayedBuild).toMatchObject({
			plannedStartDate: '2026-04-27',
			plannedFinishDate: '2026-05-03',
			capacityStatus: 'deferred'
		});
		expect(delayedBuild.delayReasons).toContain('supplier-lead-time');
		expect(delayedBuild.delayReasons).toContain('bo-capacity-constraint');
		expect(delayedSalesOrder).toMatchObject({
			feasibleDueDate: '2026-05-03',
			onTime: false
		});
		expect(delayedSalesOrder?.delayReasons).toContain('supplier-lead-time');
		expect(delayedSalesOrder?.delayReasons).toContain('bo-capacity-constraint');
	});

	it('marks SO as on-time-at-risk when covered by overdue committed BO', () => {
		const salesOrders: SalesOrder[] = [
			{
				id: 'so:1001',
				orderNumber: 'SO-1001',
				status: 'open',
				sourceLayer: 'committed-plan',
				lines: [{ id: 'so-line:1001:1', partId: 'part:fg-1000', quantity: 5, dueDate: '2026-04-12' }]
			},
			{
				id: 'so:1002',
				orderNumber: 'SO-1002',
				status: 'open',
				sourceLayer: 'committed-plan',
				lines: [{ id: 'so-line:1002:1', partId: 'part:fg-1000', quantity: 5, dueDate: '2026-04-19' }]
			}
		];
		const demandTimelines: DemandTimeline[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				granularity: 'week',
				layers: ['committed-plan', 'scenario-plan'],
				buckets: [
					{
						bucket: baselineScenarioSeed.scenario.projectionBuckets[0],
						committedSalesOrderDemand: 5,
						projectedSalesOrderDemand: 0,
						totalDemand: 5
					},
					{
						bucket: baselineScenarioSeed.scenario.projectionBuckets[1],
						committedSalesOrderDemand: 5,
						projectedSalesOrderDemand: 0,
						totalDemand: 5
					}
				],
				signals: [
					{
						id: 'demand:committed:so-line:1001:1',
						scenarioId: baselineScenarioSeed.scenario.id,
						partId: 'part:fg-1000',
						bucketKey: '2026-W15',
						requiredDate: '2026-04-12',
						quantity: 5,
						layer: 'committed-plan',
						sourceType: 'committed-sales-order-line',
						sourceId: 'so-line:1001:1',
						label: 'SO-1001',
						salesOrderId: 'so:1001',
						salesOrderLineId: 'so-line:1001:1'
					},
					{
						id: 'demand:committed:so-line:1002:1',
						scenarioId: baselineScenarioSeed.scenario.id,
						partId: 'part:fg-1000',
						bucketKey: '2026-W16',
						requiredDate: '2026-04-19',
						quantity: 5,
						layer: 'committed-plan',
						sourceType: 'committed-sales-order-line',
						sourceId: 'so-line:1002:1',
						label: 'SO-1002',
						salesOrderId: 'so:1002',
						salesOrderLineId: 'so-line:1002:1'
					}
				]
			}
		];
		// W15: covered by opening stock. W16: covered only by overdue committed BO.
		const fgPlans: FGPlan[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				buckets: [
					{
						partId: 'part:fg-1000',
						bucketKey: '2026-W15',
						startDate: '2026-04-06',
						endDate: '2026-04-12',
						openingStock: 5,
						incomingSupply: 0,
						overdueIncomingSupply: 0,
						availableBeforeDemand: 5,
						committedDemand: 5,
						projectedDemand: 0,
						demand: 5,
						shortage: 0,
						requiredBuildQuantity: 0,
						closingStock: 0,
						coverageStatus: 'covered',
						supplyRiskReasons: [],
						sourceBuildOrderIds: [],
						overdueSourceBuildOrderIds: [],
						relatedDemandSignalIds: ['demand:committed:so-line:1001:1'],
						relatedSalesOrderIds: ['so:1001']
					},
					{
						partId: 'part:fg-1000',
						bucketKey: '2026-W16',
						startDate: '2026-04-13',
						endDate: '2026-04-19',
						openingStock: 0,
						incomingSupply: 5,
						overdueIncomingSupply: 5,
						availableBeforeDemand: 5,
						committedDemand: 5,
						projectedDemand: 0,
						demand: 5,
						shortage: 0,
						requiredBuildQuantity: 0,
						closingStock: 0,
						coverageStatus: 'covered-at-risk',
						supplyRiskReasons: ['overdue-committed-bo'],
						sourceBuildOrderIds: ['bo:committed:overdue-1'],
						overdueSourceBuildOrderIds: ['bo:committed:overdue-1'],
						relatedDemandSignalIds: ['demand:committed:so-line:1002:1'],
						relatedSalesOrderIds: ['so:1002']
					}
				]
			}
		];

		const result = runFeasibilityPass({
			scenario: baselineScenarioSeed.scenario,
			salesOrders,
			demandTimelines,
			fgPlans,
			buildPlans: [],
			purchasePlans: [],
			componentDemands: [],
			componentCoverage: [],
			stockPositions: [],
			committedPurchaseOrders: []
		});

		const so1 = result.salesOrderImpact.items.find((item) => item.salesOrderId === 'so:1001');
		const so2 = result.salesOrderImpact.items.find((item) => item.salesOrderId === 'so:1002');

		// SO1: covered by opening stock — clean, no risk
		expect(so1).toMatchObject({
			onTime: true,
			isAtRisk: false,
			riskReasons: []
		});
		expect(so1?.coverageSources.openingStockQuantity).toBe(5);
		expect(so1?.coverageSources.committedBOQuantity).toBe(0);

		// SO2: covered by overdue committed BO — on time but flagged at risk
		expect(so2).toMatchObject({
			onTime: true,
			isAtRisk: true,
			riskReasons: ['overdue-committed-bo']
		});
		expect(so2?.coverageSources.committedBOQuantity).toBe(5);
		expect(so2?.coverageSources.committedBOIds).toContain('bo:committed:overdue-1');
		expect(so2?.coverageSources.openingStockQuantity).toBe(0);
	});
});
