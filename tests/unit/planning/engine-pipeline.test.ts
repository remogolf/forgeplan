import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import { buildPlanningStateGraph } from '$lib/planning/engine/pipeline';
import { buildPlanningDebugViewModel } from '$lib/planning/debug/viewmodel';

function createFoundation(): CommittedDataFoundation {
	return {
		generatedAt: '2026-04-01T10:00:00Z',
		auth: {
			baseUrl: 'https://inventree.example.com',
			authenticated: true,
			tokenConfigured: true,
			userName: 'planner'
		},
		salesOrders: baselineScenarioSeed.salesOrders,
		buildOrders: baselineScenarioSeed.committedBuildOrders,
		purchaseOrders: [],
		stockPositions: baselineScenarioSeed.stockPositions,
		parts: baselineScenarioSeed.parts,
		boms: [baselineScenarioSeed.bom],
		supplierParts: [],
		leadTimes: [],
		issues: [],
		capabilityReport: {} as CommittedDataFoundation['capabilityReport']
	};
}

describe('planning engine pipeline', () => {
	it('builds a state graph aligned to the planning chain', () => {
		const stateGraph = buildPlanningStateGraph(createFoundation(), {
			focusPartId: 'part:fg-1000'
		});

		expect(stateGraph.rawInputs.focusPartId).toBe('part:fg-1000');
		expect(stateGraph.demandTimeline.focusTimeline?.buckets.length).toBeGreaterThan(0);
		expect(stateGraph.fgNetting.focusPlan?.buckets.length).toBeGreaterThan(0);
		expect(stateGraph.fgShortage.totalShortageQuantity).toBeGreaterThan(0);
		expect(stateGraph.boSchedule.focusPlan?.recommendations.length).toBeGreaterThan(0);
		expect(stateGraph.componentDemand.demands.length).toBeGreaterThan(0);
		expect(stateGraph.componentNetting.plans.length).toBeGreaterThan(0);
		expect(stateGraph.poSchedule.plans.length).toBeGreaterThanOrEqual(0);
		expect(stateGraph.soOutcome.summary?.items.length).toBeGreaterThan(0);
	});

	it('builds debug blocks for every planning state', () => {
		const debug = buildPlanningDebugViewModel(
			buildPlanningStateGraph(createFoundation(), {
				focusPartId: 'part:fg-1000'
			})
		);

		expect(debug.blocks).toHaveLength(10);
		expect(debug.blocks[0]?.id).toBe('raw-inputs');
		expect(debug.blocks[debug.blocks.length - 1]?.id).toBe('so-outcome');
	});
});
