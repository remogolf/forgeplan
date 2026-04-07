import { describe, expect, it } from 'vitest';
import type { FGPlan, FGPlanBucket } from '$lib/domain/planning/fg-plan';
import type { CapacityAssumption, Scenario } from '$lib/domain/planning/scenario';
import type { DayBucketKey } from '$lib/types/common';
import { scheduleBuildOrders } from '$lib/services/planning/bo-scheduler';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Build a minimal FGPlanBucket with the fields bo-scheduler cares about. */
function makeBucket(
	bucketKey: DayBucketKey,
	shortage: number,
	relatedSalesOrderIds: string[] = []
): FGPlanBucket {
	const bucket = baselineScenarioSeed.scenario.projectionBuckets.find((b) => b.key === bucketKey)!;
	return {
		partId: 'part:fg-1000',
		bucketKey,
		startDate: bucket.startDate,
		endDate: bucket.endDate,
		openingStock: 0,
		incomingSupply: 0,
		overdueIncomingSupply: 0,
		availableBeforeDemand: 0,
		committedDemand: shortage,
		projectedDemand: 0,
		demand: shortage,
		shortage,
		requiredBuildQuantity: shortage,
		closingStock: 0,
		coverageStatus: shortage > 0 ? 'short' : 'covered',
		supplyRiskReasons: [],
		sourceBuildOrderIds: [],
		overdueSourceBuildOrderIds: [],
		relatedDemandSignalIds: [],
		relatedSalesOrderIds
	};
}

function makeFGPlan(buckets: FGPlanBucket[]): FGPlan {
	return {
		scenarioId: baselineScenarioSeed.scenario.id,
		partId: 'part:fg-1000',
		buckets
	};
}

/** Clone the baseline scenario and override policyFlags and capacityAssumptions. */
function makeScenario(
	capacityPerWeek: number,
	smoothingHorizonWeeks: number | null,
	bucketKeys: DayBucketKey[] = ['2026-W15', '2026-W16', '2026-W17', '2026-W18']
): Scenario {
	const capacityAssumptions: CapacityAssumption[] = bucketKeys.map((key) => ({
		resourceId: 'wc:assembly',
		resourceLabel: 'Assembly Cell',
		bucketKey: key,
		availableUnits: capacityPerWeek
	}));
	return {
		...baselineScenarioSeed.scenario,
		capacityAssumptions,
		policyFlags: {
			...baselineScenarioSeed.scenario.policyFlags,
			capacitySmoothingHorizonWeeks: smoothingHorizonWeeks
		}
	};
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('scheduleBuildOrders', () => {
	it('A — smoothing disabled (null): emits one BO per shortage bucket', () => {
		const scenario = makeScenario(50, null);
		const fgPlan = makeFGPlan([makeBucket('2026-W15', 10), makeBucket('2026-W16', 10)]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(2);
		expect(recs[0]!.sourceDemandBucketKey).toBe('2026-W15');
		expect(recs[0]!.requestedQuantity).toBe(10);
		expect(recs[1]!.sourceDemandBucketKey).toBe('2026-W16');
		expect(recs[1]!.requestedQuantity).toBe(10);
	});

	it('B — capacity exactly equals shortage: one BO per bucket, no merging', () => {
		const scenario = makeScenario(10, 4);
		const fgPlan = makeFGPlan([makeBucket('2026-W15', 10), makeBucket('2026-W16', 10)]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(2);
		expect(recs[0]!.requestedQuantity).toBe(10);
		expect(recs[1]!.requestedQuantity).toBe(10);
	});

	it('C — spare capacity covers both shortage buckets: single merged BO for total', () => {
		const scenario = makeScenario(50, 4);
		const fgPlan = makeFGPlan([makeBucket('2026-W15', 10), makeBucket('2026-W16', 10)]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(1);
		expect(recs[0]!.requestedQuantity).toBe(20);
		expect(recs[0]!.sourceDemandBucketKey).toBe('2026-W15');
		expect(recs[0]!.consumedDemandBucketKeys).toEqual(['2026-W15', '2026-W16']);
	});

	it('D — spare capacity too small to fully cover next bucket: two separate BOs', () => {
		// Capacity 12 — covers W15's shortage of 10, leaving 2 spare — cannot fully cover W16's 15.
		const scenario = makeScenario(12, 4);
		const fgPlan = makeFGPlan([makeBucket('2026-W15', 10), makeBucket('2026-W16', 15)]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(2);
		expect(recs[0]!.requestedQuantity).toBe(10);
		expect(recs[0]!.sourceDemandBucketKey).toBe('2026-W15');
		expect(recs[1]!.requestedQuantity).toBe(15);
		expect(recs[1]!.sourceDemandBucketKey).toBe('2026-W16');
	});

	it('E — MOQ over-build surplus absorbs next bucket shortage: only one BO emitted', () => {
		// Shortage W15 = 3. A MOQ of 10 bumps the BO to 10. Surplus = 7.
		// W16 shortage = 5 — absorbed by the 7-unit surplus → no second BO.
		const scenario = {
			...makeScenario(50, 4),
			quantityRules: [{ partId: 'part:fg-1000', minimumOrderQuantity: 10 }]
		};
		const fgPlan = makeFGPlan([makeBucket('2026-W15', 3), makeBucket('2026-W16', 5)]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(1);
		expect(recs[0]!.requestedQuantity).toBe(10);
		expect(recs[0]!.sourceDemandBucketKey).toBe('2026-W15');
	});

	it('F — consumedDemandBucketKeys includes anchor and all pulled buckets', () => {
		const scenario = makeScenario(50, 4);
		// Three shortage buckets — all should fit in one BO.
		const fgPlan = makeFGPlan([
			makeBucket('2026-W15', 5),
			makeBucket('2026-W16', 5),
			makeBucket('2026-W17', 5)
		]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(1);
		expect(recs[0]!.consumedDemandBucketKeys).toEqual(['2026-W15', '2026-W16', '2026-W17']);
	});

	it('G — relatedSalesOrderIds is the union of all covered buckets', () => {
		const scenario = makeScenario(50, 4);
		const fgPlan = makeFGPlan([
			makeBucket('2026-W15', 5, ['so:1', 'so:2']),
			makeBucket('2026-W16', 5, ['so:2', 'so:3'])
		]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(1);
		expect(recs[0]!.relatedSalesOrderIds.sort()).toEqual(['so:1', 'so:2', 'so:3']);
	});

	it('horizon limit — future bucket beyond smoothing horizon is not pulled in', () => {
		// Horizon = 1 week: only the immediately next bucket (W16) may be merged.
		// W17 is 2 weeks ahead and must not be consumed.
		const scenario = makeScenario(50, 1);
		const fgPlan = makeFGPlan([
			makeBucket('2026-W15', 5),
			makeBucket('2026-W16', 5),
			makeBucket('2026-W17', 5)
		]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		// W15 + W16 merged; W17 separate.
		expect(recs).toHaveLength(2);
		expect(recs[0]!.consumedDemandBucketKeys).toEqual(['2026-W15', '2026-W16']);
		expect(recs[1]!.sourceDemandBucketKey).toBe('2026-W17');
	});

	it('no-shortage buckets are skipped entirely', () => {
		const scenario = makeScenario(50, 4);
		// W15 has no shortage; W16 does.
		const fgPlan = makeFGPlan([makeBucket('2026-W15', 0), makeBucket('2026-W16', 8)]);

		const { buildPlans } = scheduleBuildOrders({
			scenario,
			fgPlans: [fgPlan],
			committedBuildOrders: []
		});

		const recs = buildPlans[0]!.recommendations;
		expect(recs).toHaveLength(1);
		expect(recs[0]!.sourceDemandBucketKey).toBe('2026-W16');
	});
});
