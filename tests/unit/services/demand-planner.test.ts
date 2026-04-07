import { describe, expect, it } from 'vitest';
import { buildDemandTimelines } from '$lib/services/planning/demand-planner';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';

describe('buildDemandTimelines', () => {
	it('clamps invalid negative projected demand to zero instead of producing negative demand', () => {
		const result = buildDemandTimelines({
			scenario: baselineScenarioSeed.scenario,
			committedSalesOrders: [],
			projectedDemandEntries: [
				{
					...baselineScenarioSeed.projectedDemandEntries[0],
					quantity: -5
				}
			]
		});

		expect(result.timelines[0].signals[0].quantity).toBe(0);
		expect(result.timelines[0].buckets[0].totalDemand).toBe(0);
	});
});
