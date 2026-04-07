import { describe, expect, it } from 'vitest';
import { explodeBuildDemand } from '$lib/services/planning/bom-explosion';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import type { BOPlan } from '$lib/domain/planning/bo-plan';
import type { BuildOrder } from '$lib/domain/orders/build-order';

function makeCommittedBO(overrides: Partial<BuildOrder> = {}): BuildOrder {
	return {
		id: 'bo:committed:001',
		orderNumber: 'WO-001',
		partId: 'part:fg-1000',
		quantity: 10,
		status: 'pending',
		plannedStartDate: '2026-04-13',
		plannedFinishDate: '2026-04-19',
		sourceLayer: 'committed-plan',
		...overrides
	};
}

const emptyBOPlans: BOPlan[] = [];

describe('explodeBuildDemand', () => {
	it('multiplies BOM quantities and uses BO start as the component required date', () => {
		const buildPlans: BOPlan[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				recommendations: [
					{
						id: 'bo-plan:fg-1000:2026-W16',
						partId: 'part:fg-1000',
						requestedQuantity: 3,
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

		const result = explodeBuildDemand({
			scenario: baselineScenarioSeed.scenario,
			buildPlans,
			boms: [baselineScenarioSeed.bom]
		});

		expect(result.issues).toHaveLength(0);
		expect(result.componentDemands).toHaveLength(1);
		expect(result.componentDemands[0]).toMatchObject({
			componentPartId: 'part:comp-a',
			parentPartId: 'part:fg-1000',
			sourceBuildOrderId: 'bo-plan:fg-1000:2026-W16',
			requiredDate: '2026-04-13',
			demandQuantity: 6
		});
	});
});

describe('explodeBuildDemand — committed BOs', () => {
	it('explodes a pending committed BO into component demand', () => {
		const result = explodeBuildDemand({
			scenario: baselineScenarioSeed.scenario,
			buildPlans: emptyBOPlans,
			boms: [baselineScenarioSeed.bom],
			committedBuildOrders: [makeCommittedBO({ quantity: 5, status: 'pending' })]
		});

		expect(result.issues).toHaveLength(0);
		expect(result.componentDemands).toHaveLength(1);
		expect(result.componentDemands[0].sourceType).toBe('committed-build-order');
		expect(result.componentDemands[0].componentPartId).toBe('part:comp-a');
		expect(result.componentDemands[0].requiredDate).toBe('2026-04-13'); // Matches plannedStartDate
		// quantity=5, quantityPer=2 → 10
		expect(result.componentDemands[0].demandQuantity).toBe(10);
	});

	it('skips completed committed BOs (stock already deducted by InvenTree)', () => {
		const result = explodeBuildDemand({
			scenario: baselineScenarioSeed.scenario,
			buildPlans: emptyBOPlans,
			boms: [baselineScenarioSeed.bom],
			committedBuildOrders: [makeCommittedBO({ status: 'complete' })]
		});

		expect(result.componentDemands).toHaveLength(0);
	});

	it('skips committed BOs with no plannedFinishDate and no plannedStartDate', () => {
		const result = explodeBuildDemand({
			scenario: baselineScenarioSeed.scenario,
			buildPlans: emptyBOPlans,
			boms: [baselineScenarioSeed.bom],
			committedBuildOrders: [
				makeCommittedBO({ plannedFinishDate: null, plannedStartDate: null })
			]
		});

		expect(result.componentDemands).toHaveLength(0);
	});

	it('uses remainingQuantity over quantity when present', () => {
		const result = explodeBuildDemand({
			scenario: baselineScenarioSeed.scenario,
			buildPlans: emptyBOPlans,
			boms: [baselineScenarioSeed.bom],
			committedBuildOrders: [
				makeCommittedBO({ quantity: 10, remainingQuantity: 3, status: 'in-progress' })
			]
		});

		// remainingQuantity=3 * quantityPer=2 = 6
		expect(result.componentDemands[0].demandQuantity).toBe(6);
	});

	it('emits a planning issue when a committed BO has no BOM', () => {
		const result = explodeBuildDemand({
			scenario: baselineScenarioSeed.scenario,
			buildPlans: emptyBOPlans,
			boms: [],
			committedBuildOrders: [makeCommittedBO({ status: 'released' })]
		});

		expect(result.componentDemands).toHaveLength(0);
		expect(result.issues).toHaveLength(1);
		expect(result.issues[0].code).toBe('missing-bom-data');
	});

	it('produces demand from both planned recommendations and committed BOs', () => {
		const plannedPlan: BOPlan = {
			scenarioId: baselineScenarioSeed.scenario.id,
			partId: 'part:fg-1000',
			recommendations: [
				{
					id: 'bo-plan:fg-1000:2026-W17',
					partId: 'part:fg-1000',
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
					earliestMaterialReadyDate: null,
					materialDelayReason: null,
					blockingComponentPartIds: [],
					relatedPurchaseRecommendationIds: [],
					sourceDemandBucketKey: '2026-W17',
					consumedDemandBucketKeys: ['2026-W17'],
					relatedSalesOrderIds: [],
					allocations: []
				}
			]
		};

		const result = explodeBuildDemand({
			scenario: baselineScenarioSeed.scenario,
			buildPlans: [plannedPlan],
			boms: [baselineScenarioSeed.bom],
			committedBuildOrders: [makeCommittedBO({ status: 'released', quantity: 6 })]
		});

		const planned = result.componentDemands.filter((d) => d.sourceType === 'planned-build-order');
		const committed = result.componentDemands.filter(
			(d) => d.sourceType === 'committed-build-order'
		);

		expect(planned).toHaveLength(1);
		expect(committed).toHaveLength(1);
		expect(planned[0].demandQuantity).toBe(8); // 4 * 2
		expect(committed[0].demandQuantity).toBe(12); // 6 * 2
	});
});
