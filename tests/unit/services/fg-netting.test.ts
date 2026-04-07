import { describe, expect, it } from 'vitest';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { DemandTimeline } from '$lib/domain/planning/demand';
import { netFinishedGoods } from '$lib/services/planning/fg-netting';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';

describe('netFinishedGoods', () => {
	it('keeps committed and projected demand visible while producing explicit FG shortage output', () => {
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
						projectedSalesOrderDemand: 1,
						totalDemand: 6
					},
					{
						bucket: baselineScenarioSeed.scenario.projectionBuckets[1],
						committedSalesOrderDemand: 2,
						projectedSalesOrderDemand: 3,
						totalDemand: 5
					}
				],
				signals: []
			}
		];
		const openingStock: StockPosition[] = [
			{
				id: 'stock:fg-1000',
				partId: 'part:fg-1000',
				quantityOnHand: 6,
				quantityAllocated: 0,
				quantityAvailable: 6,
				asOfDate: '2026-04-01',
				sourceLayer: 'committed-plan'
			}
		];
		const incomingBuildOrders: BuildOrder[] = [
			{
				id: 'bo:committed:1',
				orderNumber: 'BO-1001',
				partId: 'part:fg-1000',
				quantity: 3,
				completedQuantity: 0,
				status: 'pending',
				sourceLayer: 'committed-plan',
				plannedFinishDate: '2026-04-19'
			}
		];

		const result = netFinishedGoods({
			scenario: baselineScenarioSeed.scenario,
			demandTimelines,
			openingStock,
			incomingBuildOrders
		});

		expect(result.fgPlans).toHaveLength(1);
		expect(result.fgPlans[0]?.buckets).toEqual([
			expect.objectContaining({
				bucketKey: '2026-W15',
				openingStock: 6,
				incomingSupply: 0,
				availableBeforeDemand: 6,
				committedDemand: 5,
				projectedDemand: 1,
				demand: 6,
				shortage: 0,
				requiredBuildQuantity: 0,
				closingStock: 0,
				coverageStatus: 'covered'
			}),
			expect.objectContaining({
				bucketKey: '2026-W16',
				openingStock: 0,
				incomingSupply: 3,
				availableBeforeDemand: 3,
				committedDemand: 2,
				projectedDemand: 3,
				demand: 5,
				shortage: 2,
				requiredBuildQuantity: 2,
				closingStock: 0,
				coverageStatus: 'short'
			})
		]);
	});

	it('carries surplus FG stock forward before creating a shortage signal', () => {
		const demandTimelines: DemandTimeline[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				granularity: 'week',
				layers: ['committed-plan', 'scenario-plan'],
				buckets: [
					{
						bucket: baselineScenarioSeed.scenario.projectionBuckets[0],
						committedSalesOrderDemand: 2,
						projectedSalesOrderDemand: 0,
						totalDemand: 2
					},
					{
						bucket: baselineScenarioSeed.scenario.projectionBuckets[1],
						committedSalesOrderDemand: 5,
						projectedSalesOrderDemand: 0,
						totalDemand: 5
					}
				],
				signals: []
			}
		];
		const openingStock: StockPosition[] = [
			{
				id: 'stock:fg-1000',
				partId: 'part:fg-1000',
				quantityOnHand: 10,
				quantityAllocated: 0,
				quantityAvailable: 10,
				asOfDate: '2026-04-01',
				sourceLayer: 'committed-plan'
			}
		];

		const result = netFinishedGoods({
			scenario: baselineScenarioSeed.scenario,
			demandTimelines,
			openingStock,
			incomingBuildOrders: []
		});

		expect(result.fgPlans[0]?.buckets[0]).toMatchObject({
			availableBeforeDemand: 10,
			closingStock: 8,
			shortage: 0,
			coverageStatus: 'covered'
		});
		expect(result.fgPlans[0]?.buckets[1]).toMatchObject({
			openingStock: 8,
			availableBeforeDemand: 8,
			closingStock: 3,
			shortage: 0,
			requiredBuildQuantity: 0,
			coverageStatus: 'covered'
		});
	});

	it('flags bucket as covered-at-risk when only overdue committed BO prevents shortage', () => {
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
				signals: []
			}
		];
		const openingStock: StockPosition[] = [
			{
				id: 'stock:fg-1000',
				partId: 'part:fg-1000',
				quantityOnHand: 5,
				quantityAllocated: 0,
				quantityAvailable: 5,
				asOfDate: '2026-04-01',
				sourceLayer: 'committed-plan'
			}
		];
		// An overdue committed BO with a rescheduled finish date landing in W16
		const incomingBuildOrders: BuildOrder[] = [
			{
				id: 'bo:committed:overdue-1',
				orderNumber: 'BO-overdue-1',
				partId: 'part:fg-1000',
				quantity: 5,
				completedQuantity: 0,
				status: 'in-progress',
				isOverdue: true,
				sourceLayer: 'committed-plan',
				plannedFinishDate: '2026-04-19'
			}
		];

		const result = netFinishedGoods({
			scenario: baselineScenarioSeed.scenario,
			demandTimelines,
			openingStock,
			incomingBuildOrders
		});

		// W15: stock covers demand cleanly
		expect(result.fgPlans[0]?.buckets[0]).toMatchObject({
			bucketKey: '2026-W15',
			shortage: 0,
			overdueIncomingSupply: 0,
			coverageStatus: 'covered',
			supplyRiskReasons: []
		});

		// W16: covered only because of the overdue BO — must flag as at-risk
		expect(result.fgPlans[0]?.buckets[1]).toMatchObject({
			bucketKey: '2026-W16',
			incomingSupply: 5,
			overdueIncomingSupply: 5,
			shortage: 0,
			coverageStatus: 'covered-at-risk',
			supplyRiskReasons: ['overdue-committed-bo']
		});
		expect(result.fgPlans[0]?.buckets[1]?.overdueSourceBuildOrderIds).toContain('bo:committed:overdue-1');

		// A planning issue must be emitted for the overdue BO
		expect(result.issues).toHaveLength(1);
		expect(result.issues[0]).toMatchObject({
			code: 'overdue-committed-bo',
			severity: 'warning',
			buildOrderId: 'bo:committed:overdue-1',
			partId: 'part:fg-1000'
		});
	});
});
