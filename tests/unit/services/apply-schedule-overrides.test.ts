import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { applyScenarioScheduleOverrides } from '$lib/services/planning/apply-schedule-overrides';
import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';
import type { Scenario } from '$lib/domain/planning/scenario';

function createPlanningView(): MaterialPlanningCockpitView {
	return {
		focusOptions: [],
		focusPartId: 'part:fg-1000',
		focusPart: baselineScenarioSeed.parts[0],
		scenario: baselineScenarioSeed.scenario,
		projectedDemandEntries: baselineScenarioSeed.projectedDemandEntries,
		demandTimeline: null,
		fgPlan: null,
		buildPlan: {
			scenarioId: baselineScenarioSeed.scenario.id,
			partId: 'part:fg-1000',
			recommendations: [
				{
					id: 'bo-plan:1',
					partId: 'part:fg-1000',
					requestedQuantity: 6,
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
					relatedPurchaseRecommendationIds: ['po-plan:1'],
					sourceDemandBucketKey: '2026-W16',
					consumedDemandBucketKeys: ['2026-W16'],
					relatedSalesOrderIds: ['so:1002'],
					allocations: []
				}
			]
		},
		componentPlans: [],
		purchasePlans: [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:comp-a',
				recommendations: [
					{
						id: 'po-plan:1',
						partId: 'part:comp-a',
						supplierPartId: 'supplier-part:comp-a',
						supplierId: 'supplier:main',
						supplierName: 'Main Supplier',
						shortageQuantity: 12,
						quantity: 20,
						requiredReceiptDate: '2026-04-19',
						projectedReceiptDate: '2026-04-19',
						orderReleaseDate: '2026-04-12',
						supplierLeadTimeDays: 7,
						quantityRuleApplications: [],
						feasibilityStatus: 'feasible',
						delayReason: null,
						delayReasons: [],
						relatedBuildOrderIds: ['bo-plan:1'],
						relatedSalesOrderIds: ['so:1002'],
						sourceShortageBucketKeys: ['2026-W16']
					}
				]
			}
		],
		salesOrderImpact: {
			scenarioId: baselineScenarioSeed.scenario.id,
			items: [
				{
					salesOrderId: 'so:1002',
					salesOrderLineId: 'so-line:1002:1',
					partId: 'part:fg-1000',
					originalDueDate: '2026-04-19',
					feasibleDueDate: '2026-04-19',
					onTime: true,
					isAtRisk: false,
					riskReasons: [],
					delayReason: null,
					delayReasons: [],
					blockingComponentPartIds: [],
					impactedByBuildOrderIds: ['bo-plan:1'],
					impactedByPurchaseRecommendationIds: ['po-plan:1'],
					coverageSources: {
						openingStockQuantity: 0,
						committedBOQuantity: 0,
						committedBOIds: [],
						recommendedBOQuantity: 0,
						recommendedBOIds: []
					}
				}
			]
		},
		committedSalesOrders: [],
		committedBuildOrders: [],
		committedPurchaseOrders: [],
		summary: {
			totalCommittedDemand: 0,
			totalProjectedDemand: 0,
			totalShortage: 0,
			totalComponentShortage: 0,
			totalRecommendedBuildQuantity: 0,
			totalRecommendedPurchaseQuantity: 0,
			materialBlockedBuildOrderCount: 0,
			delayedSalesOrderCount: 0
		},
		issues: [],
		stateGraph: null
	};
}

describe('applyScenarioScheduleOverrides', () => {
	it('applies manual PO and BO date overrides and propagates SO delay', () => {
		const scenario: Scenario = {
			...baselineScenarioSeed.scenario,
			scheduleOverrides: [
				{
					entityType: 'purchase-recommendation' as const,
					entityId: 'po-plan:1',
					startDate: '2026-04-18',
					endDate: '2026-04-24'
				},
				{
					entityType: 'build-order' as const,
					entityId: 'bo-plan:1',
					startDate: '2026-04-24',
					endDate: '2026-04-30'
				}
			]
		};

		const result = applyScenarioScheduleOverrides(createPlanningView(), scenario);
		const purchaseRecommendation = result.purchasePlans[0].recommendations[0];
		const buildRecommendation = result.buildPlan?.recommendations[0];
		const salesOrderImpact = result.salesOrderImpact?.items[0];

		expect(purchaseRecommendation.orderReleaseDate).toBe('2026-04-18');
		expect(purchaseRecommendation.projectedReceiptDate).toBe('2026-04-24');
		expect(purchaseRecommendation.delayReasons).toContain('manual-review');

		expect(buildRecommendation?.plannedStartDate).toBe('2026-04-24');
		expect(buildRecommendation?.plannedFinishDate).toBe('2026-04-30');
		expect(buildRecommendation?.delayReasons).toContain('manual-review');

		expect(salesOrderImpact?.feasibleDueDate).toBe('2026-04-30');
		expect(salesOrderImpact?.onTime).toBe(false);
		expect(salesOrderImpact?.delayReasons).toContain('manual-review');
	});

	it('applies manual SO date overrides after dependency propagation', () => {
		const scenario: Scenario = {
			...baselineScenarioSeed.scenario,
			scheduleOverrides: [
				{
					entityType: 'sales-order' as const,
					entityId: 'so:1002',
					startDate: null,
					endDate: '2026-04-25'
				}
			]
		};

		const result = applyScenarioScheduleOverrides(createPlanningView(), scenario);
		const salesOrderImpact = result.salesOrderImpact?.items[0];

		expect(salesOrderImpact?.feasibleDueDate).toBe('2026-04-25');
		expect(salesOrderImpact?.onTime).toBe(false);
		expect(salesOrderImpact?.delayReasons).toContain('manual-review');
	});
});
