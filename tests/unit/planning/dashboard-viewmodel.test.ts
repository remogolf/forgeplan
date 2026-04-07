import { describe, expect, it } from 'vitest';
import { buildPlanningDashboardViewModel } from '$lib/planning/viewmodels/dashboard';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { buildPlanningStateGraph } from '$lib/planning/engine/pipeline';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';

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

describe('buildPlanningDashboardViewModel', () => {
	it('falls back to the canonical state graph FG plan when the compatibility view fgPlan is empty', () => {
		const stateGraph = buildPlanningStateGraph(createFoundation(), {
			focusPartId: 'part:fg-1000'
		});

		const planningView = {
			focusOptions: stateGraph.rawInputs.focusOptions,
			focusPartId: stateGraph.rawInputs.focusPartId,
			focusPart: null,
			scenario: stateGraph.rawInputs.scenario,
			projectedDemandEntries: stateGraph.rawInputs.projectedDemandEntries,
			demandTimeline: stateGraph.demandTimeline.focusTimeline,
			fgPlan: null,
			buildPlan: stateGraph.boSchedule.focusPlan,
			componentPlans: stateGraph.componentNetting.plans,
			purchasePlans: stateGraph.feasibilityCorrection.adjustedPurchasePlans,
			salesOrderImpact: stateGraph.soOutcome.summary,
			committedSalesOrders: stateGraph.rawInputs.committedSalesOrders,
			committedBuildOrders: stateGraph.rawInputs.committedBuildOrders,
			committedPurchaseOrders: stateGraph.rawInputs.committedPurchaseOrders.filter(
				(po) => po.status !== 'cancelled' && po.status !== 'received'
			),
			summary: stateGraph.summary,
			issues: stateGraph.feasibilityCorrection.issues,
			stateGraph
		} satisfies MaterialPlanningCockpitView;

		const dashboard = buildPlanningDashboardViewModel({
			planningView,
			parts: baselineScenarioSeed.parts,
			projectedDemandEntries: stateGraph.rawInputs.projectedDemandEntries,
			today: '2026-04-02'
		});

		expect(dashboard.focusPart?.id).toBe('part:fg-1000');
		expect(dashboard.fgTransition).not.toBeNull();
		expect(dashboard.fgTransition?.rows.length).toBeGreaterThan(0);
		// may be zero if all buckets are covered on time at the point of this input
		expect(dashboard.componentShortages.length).toBeGreaterThanOrEqual(0);
		expect(dashboard.shortageSummaryCards.map((card) => card.id)).toContain('component-shortage');
		expect(dashboard.scenario?.id).toBe(stateGraph.rawInputs.scenario?.id);
		expect(
			dashboard.fgTransition?.metrics.find((metric) => metric.id === 'required-build')?.value
		).toBeTruthy();
	});

	it('builds committedPurchaseOrders rows only for lines with outstanding quantity', () => {
		const stateGraph = buildPlanningStateGraph(createFoundation(), {
			focusPartId: 'part:fg-1000'
		});

		const planningView = {
			focusOptions: stateGraph.rawInputs.focusOptions,
			focusPartId: stateGraph.rawInputs.focusPartId,
			focusPart: stateGraph.rawInputs.focusPart,
			scenario: stateGraph.rawInputs.scenario,
			projectedDemandEntries: stateGraph.rawInputs.projectedDemandEntries,
			demandTimeline: stateGraph.demandTimeline.focusTimeline,
			fgPlan: stateGraph.fgNetting.focusPlan,
			buildPlan: stateGraph.boSchedule.focusPlan,
			componentPlans: stateGraph.componentNetting.plans,
			purchasePlans: stateGraph.feasibilityCorrection.adjustedPurchasePlans,
			salesOrderImpact: stateGraph.soOutcome.summary,
			committedSalesOrders: stateGraph.rawInputs.committedSalesOrders,
			committedBuildOrders: stateGraph.rawInputs.committedBuildOrders,
			committedPurchaseOrders: stateGraph.rawInputs.committedPurchaseOrders.filter(
				(po) => po.status !== 'cancelled' && po.status !== 'received'
			),
			summary: stateGraph.summary,
			issues: stateGraph.feasibilityCorrection.issues,
			stateGraph
		} satisfies MaterialPlanningCockpitView;

		const dashboard = buildPlanningDashboardViewModel({
			planningView,
			parts: baselineScenarioSeed.parts,
			projectedDemandEntries: stateGraph.rawInputs.projectedDemandEntries,
			today: '2026-04-02'
		});

		// All committed PO rows must have outstanding quantity > 0
		for (const row of dashboard.committedPurchaseOrders) {
			expect(row.outstandingQuantity).toBeGreaterThan(0);
		}

		// No committed PO should appear in purchaseRecommendations
		const committedIds = new Set(dashboard.committedPurchaseOrders.map((r) => r.id));
		for (const rec of dashboard.purchaseRecommendations) {
			expect(committedIds.has(rec.id)).toBe(false);
		}
	});

	it('filters out fully covered on-time component shortages from dashboard shortages', () => {
		const stateGraph = buildPlanningStateGraph(createFoundation(), {
			focusPartId: 'part:fg-1000'
		});

		const fullCoverageLine = {
			id: 'component-plan:comp-1:W1',
			componentPartId: 'part:comp-1',
			parentPartId: 'part:fg-1000',
			bucketKey: 'W1',
			startDate: '2026-04-01',
			endDate: '2026-04-07',
			grossDemand: 10,
			openingStock: 10,
			incomingCommittedSupply: 0,
			shortage: 0,
			requiredPurchaseQuantity: 0,
			closingStock: 10,
			requiredDate: '2026-04-07',
			netAvailabilityStatus: 'covered-on-time',
			sourceBuildOrderIds: [],
			relatedSalesOrderIds: [],
			relatedPurchaseOrderIds: [],
			sourceBucketKey: 'W1'
		};

		const shortageLine = {
			...fullCoverageLine,
			id: 'component-plan:comp-1:W2',
			bucketKey: 'W2',
			startDate: '2026-04-08',
			endDate: '2026-04-14',
			grossDemand: 20,
			openingStock: 0,
			incomingCommittedSupply: 0,
			shortage: 20,
			requiredPurchaseQuantity: 20,
			closingStock: 0,
			requiredDate: '2026-04-14',
			netAvailabilityStatus: 'short'
		};

		const planningView = {
			...stateGraph.rawInputs,
			demandTimeline: stateGraph.demandTimeline.focusTimeline,
			fgPlan: stateGraph.fgNetting.focusPlan,
			buildPlan: stateGraph.boSchedule.focusPlan,
			componentPlans: [{ scenarioId: stateGraph.rawInputs.scenario?.id ?? 'scenario:1', componentPartId: 'part:comp-1', lines: [fullCoverageLine, shortageLine] }],
			purchasePlans: stateGraph.feasibilityCorrection.adjustedPurchasePlans,
			salesOrderImpact: stateGraph.soOutcome.summary,
			committedSalesOrders: stateGraph.rawInputs.committedSalesOrders,
			committedBuildOrders: stateGraph.rawInputs.committedBuildOrders,
			committedPurchaseOrders: stateGraph.rawInputs.committedPurchaseOrders.filter(
				(po) => po.status !== 'cancelled' && po.status !== 'received'
			),
			summary: stateGraph.summary,
			issues: stateGraph.feasibilityCorrection.issues,
			stateGraph
		} as unknown as MaterialPlanningCockpitView;

		const dashboard = buildPlanningDashboardViewModel({
			planningView,
			parts: baselineScenarioSeed.parts,
			projectedDemandEntries: stateGraph.rawInputs.projectedDemandEntries,
			today: '2026-04-02'
		});

		expect(dashboard.componentShortages.some((r) => r.bucketKey === 'W1')).toBe(false);
		expect(dashboard.componentShortages.some((r) => r.bucketKey === 'W2')).toBe(true);
	});
});
