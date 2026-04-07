import { describe, it, expect } from 'vitest';
import { buildCockpitUsabilityViewModel } from '$lib/viewmodels/cockpit/usability';
import type { PlanningDashboardViewModel } from '$lib/planning/viewmodels/dashboard';
import type { ISODateString } from '$lib/types/common';
import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';

describe('buildCockpitUsabilityViewModel', () => {
	const today = '2026-04-01' as ISODateString;

	const mockPlanningView = {
		committedSalesOrders: [
			{
				key: 'committed-sales-order:so:1',
				id: 'so:1',
				orderNumber: 'SO-1',
				status: 'open',
				targetDate: '2026-04-07',
				lines: []
			}
		],
		committedBuildOrders: [],
		committedPurchaseOrders: [
			{
				key: 'committed-purchase-order:po:1',
				id: 'po:1',
				orderNumber: 'PO-001',
				status: 'placed',
				lines: [
					{
						id: 'po-line:1',
						partId: 'part:2',
						requiredReceiptDate: '2026-04-04'
					}
				]
			}
		]
	} as unknown as MaterialPlanningCockpitView;

	const mockDashboard = {
		demandTimeline: null,
		projectedDemandEntries: [],
		focusPart: { id: 'part:1', sku: 'PART-1', name: 'Part 1', type: 'finished-good' as const, procurementType: 'manufacture' as const, defaultUom: 'ea', sourceTrace: { system: 'inventree' as const, recordType: 'part', recordId: 1 } },
		scenario: {
			id: 'scenario:1',
			name: 'Test Scenario',
			description: '',
			notes: '',
			horizon: {
				startDate: '2026-04-01',
				endDate: '2026-05-01',
				lookbackWeeks: 0,
				bucketGranularity: 'week',
				bucketKeys: ['2026-W14', '2026-W15']
			},
			projectionBuckets: [
				{ key: '2026-W14', startDate: '2026-04-01', endDate: '2026-04-07', granularity: 'week' as const },
				{ key: '2026-W15', startDate: '2026-04-08', endDate: '2026-04-14', granularity: 'week' as const }
			],
			defaultCapacityUnits: 100,
			capacityOverrides: [],
			capacityAssumptions: [],
			leadTimeOverrides: [],
			quantityRules: []
		},
		summary: null,
		fgTransition: {
			key: 'fg:part:1',
			rows: [],
			maxQuantity: 0,
			partLabel: 'PART-1 Part 1'
		},
		shortageSummaryCards: [],
		componentShortages: [
			{
				key: 'component-shortage:part:2:W1',
				partId: 'part:2',
				partLabel: 'PART-2 Component',
				bucketKey: 'W1',
				requiredDate: '2026-04-05',
				status: 'short',
				openingStock: 0,
				incomingCommittedSupply: 0,
				grossDemand: 10,
				shortage: 10,
				closingStock: -10,
				relatedBuildOrderIds: ['bo:1'],
				relatedSalesOrderIds: ['so:1'],
				relatedPurchaseRecommendationIds: ['po:1'],
				reasonCodes: ['component-shortage']
			}
		],
		issues: [],
		committedSalesOrders: [
			{
				key: 'committed-sales-order:so:1',
				id: 'so:1',
				orderLabel: 'SO-1',
				status: 'open' as const,
				displayStatus: 'on-time' as const,
				targetDate: '2026-04-07' as ISODateString,
				relatedBuildOrderIds: []
			}
		],
		committedBuildOrders: [],
		committedPurchaseOrders: [
			{
				key: 'committed-purchase-order:po-line:1',
				id: 'po-line:1',
				orderLabel: 'PO-001',
				partId: 'part:2',
				partLabel: 'PART-2 Component',
				supplierLabel: 'Supplier B',
				outstandingQuantity: 10,
				requiredReceiptDate: '2026-04-04' as ISODateString,
				status: 'placed' as const,
				relatedShortageKeys: ['component-shortage:part:2:W1'],
				relatedBuildOrderIds: ['bo:1']
			}
		],
		buildOrders: [
			{
				key: 'build-order:bo:1',
				id: 'bo:1',
				orderLabel: 'BO-1',
				bucketKey: 'W1',
				quantity: 10,
				coverageSummary: 'W1',
				peggingBreakdown: [],
				remnantQuantity: 0,
				capacityStart: '2026-04-01',
				capacityFinish: '2026-04-03',
				materialReadyDate: '2026-04-05',
				plannedStart: '2026-04-05',
				plannedFinish: '2026-04-07',
				status: 'delayed',
				capacityStatus: 'Capacity OK',
				feasibilityStatus: 'Material Late',
				blockingPartLabels: ['PART-2'],
				reasonCodes: ['material-arrival-delay'],
				relatedSalesOrderIds: ['so:1'],
				relatedPurchaseRecommendationIds: ['po:1'],
				relatedShortageKeys: ['component-shortage:part:2:W1']
			}
		],
		purchaseRecommendations: [
		{
		key: 'purchase-recommendation:po:1',
		id: 'po:1',
		partId: 'part:2',
		partLabel: 'PART-2 Component',
		supplierLabel: 'Supplier A',
		shortageQuantity: 10,
		quantity: 10,
		quantityRuleLabels: [],
		coverageSummary: 'BO-1',
		peggingBreakdown: [],
		remnantQuantity: 0,
		requiredReceiptDate: '2026-04-05',
		projectedReceiptDate: '2026-04-06',
				orderReleaseDate: '2026-03-30',
				leadTimeDays: 7,
				status: 'delayed',
				feasibilityStatus: 'Late',
				reasonCodes: ['supplier-lead-time'],
				relatedBuildOrderIds: ['bo:1'],
				relatedSalesOrderIds: ['so:1'],
				relatedShortageKeys: ['component-shortage:part:2:W1']
			}
		],
		salesOrderImpacts: [
			{
				key: 'sales-order:so:1',
				id: 'so:1',
				orderLabel: 'SO-1',
				lineId: 'line:1',
				originalDueDate: '2026-04-07',
				feasibleDueDate: '2026-04-08',
				status: 'delayed',
				reasonCodes: ['bo-capacity-constraint'],
				blockingPartLabels: ['PART-2'],
				relatedBuildOrderIds: ['bo:1'],
				relatedPurchaseRecommendationIds: ['po:1']
			}
		],
		debug: {
			blocks: []
		}
	} as unknown as PlanningDashboardViewModel;

	it('should build a timeline model from dashboard data', () => {
		const result = buildCockpitUsabilityViewModel({
			planningView: mockPlanningView,
			dashboard: mockDashboard,
			selectedKey: null,
			today
		});

		expect(result.timeline).not.toBeNull();
		expect(result.timeline?.rows).toHaveLength(4); // SO, BO, PO, Warning
		
		const soRow = result.timeline?.rows.find(r => r.id === 'so:so:1');
		// 1 committed SO milestone + 1 original-promise milestone + 1 delayed milestone = 3
		expect(soRow?.events).toHaveLength(3);

		const committedSOItem = soRow?.events.find(i => i.entityKey === 'committed-sales-order:so:1');
		expect(committedSOItem?.label).toBe('SO-1');
		expect(committedSOItem?.shape).toBe('milestone');

		// The delayed feasible-date milestone is the hypothetical item
		const scenarioSOItem = soRow?.events.find(i => i.state === 'hypothetical');
		expect(scenarioSOItem?.label).toBe('← Delayed');

		const boRow = result.timeline?.rows.find(r => r.id === 'bo:bo:1');
		expect(boRow?.events).toHaveLength(1);
		expect(boRow?.events[0].label).toBe('BO-1');
	});

	it('should resolve reachable keys for highlighting', () => {
		const result = buildCockpitUsabilityViewModel({
			planningView: mockPlanningView,
			dashboard: mockDashboard,
			selectedKey: 'sales-order:so:1',
			today
		});

		expect(result.selectedKey).toBe('sales-order:so:1');
		expect(result.highlightedKeys).toContain('sales-order:so:1');
		expect(result.highlightedKeys).toContain('build-order:bo:1');
		expect(result.highlightedKeys).toContain('purchase-recommendation:po:1');
		expect(result.highlightedKeys).toContain('component-shortage:part:2:W1');
	});

	it('should derive selection detail for a selected SO', () => {
		const result = buildCockpitUsabilityViewModel({
			planningView: mockPlanningView,
			dashboard: mockDashboard,
			selectedKey: 'sales-order:so:1',
			today
		});

		expect(result.selectedDetail).not.toBeNull();
		expect(result.selectedDetail?.kind).toBe('sales-order');
		expect(result.selectedDetail?.title).toBe('SO-1');
		expect(result.selectedDetail?.relatedGroups).toHaveLength(4); // Committed SOs, BOs, POs, Shortages
	});

	it('should include committed PO as milestone in purchase-orders row with state committed-open', () => {
		const result = buildCockpitUsabilityViewModel({
			planningView: mockPlanningView,
			dashboard: mockDashboard,
			selectedKey: null,
			today
		});

		const poRow = result.timeline?.rows.find((l) => l.id === 'po:po:1');
		const committedItem = poRow?.events.find(
			(i) => i.key === 'timeline:cpo:po-line:1'
		);

		expect(committedItem).toBeDefined();
		expect(committedItem?.state).toBe('committed-open');
		expect(committedItem?.shape).toBe('milestone');
		expect(committedItem?.status).toBe('on-time');
	});

	it('should skip committed PO with null requiredReceiptDate from timeline', () => {
		const mockViewWithNullDate = {
			...mockPlanningView,
			committedPurchaseOrders: [
				{ ...mockPlanningView.committedPurchaseOrders[0], lines: [{ id: 'po-line:1', requiredReceiptDate: null }] }
			]
		} as unknown as MaterialPlanningCockpitView;

		const result = buildCockpitUsabilityViewModel({
			planningView: mockViewWithNullDate,
			dashboard: mockDashboard,
			selectedKey: null,
			today
		});

		const poRow = result.timeline?.rows.find((l) => l.id === 'po:po:1');
		const committedItem = poRow?.events.find((i) => i.state === 'committed-open');
		expect(committedItem).toBeUndefined();
	});

	it('should include committed PO in entity index and surface it via shortage highlight', () => {
		const result = buildCockpitUsabilityViewModel({
			planningView: mockPlanningView,
			dashboard: mockDashboard,
			selectedKey: 'component-shortage:part:2:W1',
			today
		});

		expect(result.highlightedKeys).toContain('committed-purchase-order:po-line:1');
	});

	it('SO impacts should appear as hypothetical state and committed SOs as committed state', () => {
		const result = buildCockpitUsabilityViewModel({
			planningView: mockPlanningView,
			dashboard: mockDashboard,
			selectedKey: null,
			today
		});

		const soRow = result.timeline?.rows.find((l) => l.id === 'so:so:1');
		const committedItem = soRow?.events.find((i) => i.state === 'committed-open');
		const scenarioItem = soRow?.events.find((i) => i.state === 'hypothetical');

		expect(committedItem?.entityKey).toBe('committed-sales-order:so:1');
		expect(scenarioItem?.entityKey).toBe('sales-order:so:1');
	});

	it('selecting committed SO highlights the linked scenario SO impact', () => {
		const result = buildCockpitUsabilityViewModel({
			planningView: mockPlanningView,
			dashboard: mockDashboard,
			selectedKey: 'committed-sales-order:so:1',
			today
		});

		expect(result.highlightedKeys).toContain('committed-sales-order:so:1');
		expect(result.highlightedKeys).toContain('sales-order:so:1');
	});

	it('committed SO with null targetDate is excluded from timeline', () => {
		const mockViewWithNoDate = {
			...mockPlanningView,
			committedSalesOrders: [
				{ ...mockPlanningView.committedSalesOrders[0], targetDate: null }
			]
		} as unknown as MaterialPlanningCockpitView;

		const result = buildCockpitUsabilityViewModel({
			planningView: mockViewWithNoDate,
			dashboard: mockDashboard,
			selectedKey: null,
			today
		});

		const soRow = result.timeline?.rows.find((l) => l.id === 'so:so:1');
		// The committed SO (with null targetDate) should be absent; the scenario SO original-promise
		// is committed-open but has entityKey 'sales-order:...', not 'committed-sales-order:...'
		const committedItem = soRow?.events.find((i) => i.entityKey === 'committed-sales-order:so:1');

		expect(committedItem).toBeUndefined();
	});

	it('committed BOs remain as committed layer in the build-orders lane', () => {
		const mockViewWithBO = {
			...mockPlanningView,
			committedBuildOrders: [
				{
					id: 'bo:committed',
					orderNumber: 'BO-COMMITTED',
					plannedStartDate: '2026-04-10',
					plannedFinishDate: '2026-04-14',
					status: 'released'
				}
			]
		} as unknown as MaterialPlanningCockpitView;

		const result = buildCockpitUsabilityViewModel({
			planningView: mockViewWithBO,
			dashboard: mockDashboard,
			selectedKey: null,
			today
		});

		const boRow = result.timeline?.rows.find((l) => l.id === 'bo:bo:committed');
		const committedBOItem = boRow?.events.find((i) => i.state === 'committed-open');

		expect(committedBOItem).toBeDefined();
		expect(committedBOItem?.shape).toBe('bar');
	});
});
