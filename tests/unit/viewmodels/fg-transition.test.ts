import { describe, expect, it } from 'vitest';
import { buildFGTransitionViewModel } from '$lib/viewmodels/cockpit/fg-transition';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import type { FGPlan } from '$lib/domain/planning/fg-plan';

describe('buildFGTransitionViewModel', () => {
	it('summarizes the first FG shortage and required build quantity clearly', () => {
		const fgPlan: FGPlan = {
			scenarioId: baselineScenarioSeed.scenario.id,
			partId: 'part:fg-1000',
			buckets: [
				{
					partId: 'part:fg-1000',
					bucketKey: '2026-W15',
					startDate: '2026-04-06',
					endDate: '2026-04-12',
					openingStock: 6,
					incomingSupply: 0,
					availableBeforeDemand: 6,
					committedDemand: 5,
					projectedDemand: 1,
					demand: 6,
					shortage: 0,
					requiredBuildQuantity: 0,
					closingStock: 0,
					coverageStatus: 'covered',
					supplyRiskReasons: [],
					sourceBuildOrderIds: [],
					overdueIncomingSupply: 0,
					overdueSourceBuildOrderIds: [],
					relatedDemandSignalIds: [],
					relatedSalesOrderIds: []
				},
				{
					partId: 'part:fg-1000',
					bucketKey: '2026-W16',
					startDate: '2026-04-13',
					endDate: '2026-04-19',
					openingStock: 0,
					incomingSupply: 3,
					availableBeforeDemand: 3,
					committedDemand: 2,
					projectedDemand: 3,
					demand: 5,
					shortage: 2,
					requiredBuildQuantity: 2,
					closingStock: 0,
					coverageStatus: 'short',
					supplyRiskReasons: [],
					sourceBuildOrderIds: ['bo:committed:1'],
					overdueIncomingSupply: 0,
					overdueSourceBuildOrderIds: [],
					relatedDemandSignalIds: [],
					relatedSalesOrderIds: ['so:1002']
				}
			]
		};

		const model = buildFGTransitionViewModel({
			fgPlan,
			part: baselineScenarioSeed.parts[0]
		});

		expect(model?.metrics.find((metric) => metric.id === 'required-build')?.value).toBe('2');
		expect(model?.metrics.find((metric) => metric.id === 'short-buckets')?.value).toBe('1');
		expect(model?.metrics.find((metric) => metric.id === 'first-shortage')?.value).toBe('2026-W16');
		expect(model?.rows[1]).toMatchObject({
			availableBeforeDemand: 3,
			requiredBuildQuantity: 2,
			coverageStatus: 'short'
		});
	});
});
