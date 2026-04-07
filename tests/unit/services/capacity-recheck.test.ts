import { describe, expect, it } from 'vitest';
import type { BOPlan } from '$lib/domain/planning/bo-plan';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { recheckBuildCapacityAfterMaterial } from '$lib/services/planning/capacity-recheck';

describe('recheckBuildCapacityAfterMaterial', () => {
	it('pushes a later material-ready BO out of an already-consumed capacity bucket', () => {
		const buildPlans: BOPlan[] = [
			{
				scenarioId: baselineScenarioSeed.scenario.id,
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
						relatedSalesOrderIds: ['so:1001'],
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
				scenarioId: baselineScenarioSeed.scenario.id,
				partId: 'part:fg-1000',
				recommendations: [
					{
						id: 'bo-plan:fg-1000:2026-W16:late',
						partId: 'part:fg-1000',
						requestedQuantity: 4,
						requestedFinishDate: '2026-04-26',
						capacityPlannedStartDate: '2026-04-13',
						capacityPlannedFinishDate: '2026-04-19',
						plannedStartDate: '2026-04-20',
						plannedFinishDate: '2026-04-26',
						capacityStatus: 'within-capacity',
						feasibilityStatus: 'at-risk',
						delayReason: 'supplier-lead-time',
						delayReasons: ['supplier-lead-time'],
						materialFeasible: true,
						earliestMaterialReadyDate: '2026-04-20',
						materialDelayReason: 'supplier-lead-time',
						blockingComponentPartIds: ['part:comp-a'],
						relatedPurchaseRecommendationIds: ['po-plan:part:comp-a:2026-W16'],
						sourceDemandBucketKey: '2026-W16',
						consumedDemandBucketKeys: ['2026-W16'],
						relatedSalesOrderIds: ['so:1002'],
						allocations: [
							{
								resourceId: 'wc:assembly',
								bucketKey: '2026-W16',
								requestedQuantity: 4,
								allocatedQuantity: 4,
								status: 'within-capacity'
							}
						]
					}
				]
			}
		];

		const result = recheckBuildCapacityAfterMaterial({
			scenario: baselineScenarioSeed.scenario,
			buildPlans
		});
		const lateBuild = result.buildPlans[1].recommendations[0];

		expect(lateBuild).toMatchObject({
			plannedStartDate: '2026-04-27',
			plannedFinishDate: '2026-05-03',
			capacityStatus: 'deferred'
		});
		expect(lateBuild.delayReasons).toContain('supplier-lead-time');
		expect(lateBuild.delayReasons).toContain('bo-capacity-constraint');
	});
});
