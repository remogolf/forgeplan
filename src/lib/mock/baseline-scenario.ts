import type { BOM } from '$lib/domain/inventory/bom';
import type { Part } from '$lib/domain/inventory/part';
import type { BuildOrder } from '$lib/domain/orders/build-order';
import type { StockPosition } from '$lib/domain/inventory/stock';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';

export interface BaselineScenarioSeed {
	scenario: Scenario;
	parts: Part[];
	bom: BOM;
	stockPositions: StockPosition[];
	salesOrders: SalesOrder[];
	committedBuildOrders: BuildOrder[];
	projectedDemandEntries: DemandProjectionEntry[];
}

export const baselineScenarioSeed: BaselineScenarioSeed = {
	scenario: {
		id: 'scenario:baseline',
		name: 'Baseline Scenario',
		description: 'Minimal seed used only to shape future UI and service contracts.',
		notes: null,
		layer: 'scenario-plan',
		baseline: {
			focusPartId: 'part:fg-1000',
			generatedAt: '2026-04-01T00:00:00Z'
		},
		horizon: {
			startDate: '2026-04-06',
			endDate: '2026-05-03',
			lookbackWeeks: 0,
			bucketGranularity: 'week',
			bucketKeys: ['2026-W15', '2026-W16', '2026-W17', '2026-W18']
		},
		projectionBuckets: [
			{
				key: '2026-W15',
				startDate: '2026-04-06',
				endDate: '2026-04-12',
				granularity: 'week'
			},
			{
				key: '2026-W16',
				startDate: '2026-04-13',
				endDate: '2026-04-19',
				granularity: 'week'
			},
			{
				key: '2026-W17',
				startDate: '2026-04-20',
				endDate: '2026-04-26',
				granularity: 'week'
			},
			{
				key: '2026-W18',
				startDate: '2026-04-27',
				endDate: '2026-05-03',
				granularity: 'week'
			}
		],
		defaultCapacityUnits: 4,
		capacityOverrides: [
			{
				resourceId: 'wc:assembly',
				resourceLabel: 'Assembly Cell',
				bucketKey: '2026-W15',
				availableUnits: 3
			}
		],
		capacityAssumptions: [
			{
				resourceId: 'wc:assembly',
				resourceLabel: 'Assembly Cell',
				bucketKey: '2026-W15',
				availableUnits: 3
			},
			{
				resourceId: 'wc:assembly',
				resourceLabel: 'Assembly Cell',
				bucketKey: '2026-W16',
				availableUnits: 4
			},
			{
				resourceId: 'wc:assembly',
				resourceLabel: 'Assembly Cell',
				bucketKey: '2026-W17',
				availableUnits: 4
			},
			{
				resourceId: 'wc:assembly',
				resourceLabel: 'Assembly Cell',
				bucketKey: '2026-W18',
				availableUnits: 4
			}
		],
		leadTimeOverrides: [],
		leadTimeAssumptions: [
			{
				subjectType: 'part',
				subjectId: 'part:comp-a',
				leadTimeDays: 14,
				source: 'manual'
			},
			{
				subjectType: 'finished-good',
				subjectId: 'part:fg-1000',
				leadTimeDays: 7,
				source: 'manual'
			}
		],
		scheduleOverrides: [],
		quantityRules: [
			{
				partId: 'part:comp-a',
				minimumOrderQuantity: 20,
				orderMultiple: 10
			}
		],
		policyFlags: {
			useCommittedOrdersAsSupply: true,
			allowPastDuePurchaseReleases: false,
			allowSplitBuildOrders: true,
			preserveCommittedOrderDates: true,
			capacitySmoothingHorizonWeeks: null
		},
		createdAt: '2026-04-01T00:00:00Z',
		updatedAt: '2026-04-01T00:00:00Z'
	},
	parts: [
		{
			id: 'part:fg-1000',
			sku: 'FG-1000',
			name: 'Finished Good 1000',
			type: 'finished-good',
			procurementType: 'manufacture',
			defaultUom: 'ea'
		},
		{
			id: 'part:comp-a',
			sku: 'COMP-A',
			name: 'Component A',
			type: 'component',
			procurementType: 'purchase',
			defaultUom: 'ea',
			leadTimeDays: 14,
			defaultSupplierId: 'supplier:main'
		}
	],
	bom: {
		id: 'bom:fg-1000',
		parentPartId: 'part:fg-1000',
		revision: 'A',
		lines: [
			{
				id: 'bom-line:fg-1000:comp-a',
				parentPartId: 'part:fg-1000',
				componentPartId: 'part:comp-a',
				quantityPer: 2
			}
		]
	},
	stockPositions: [
		{
			id: 'stock:fg-1000',
			partId: 'part:fg-1000',
			quantityOnHand: 8,
			quantityAllocated: 2,
			quantityAvailable: 6,
			asOfDate: '2026-04-01',
			sourceLayer: 'committed-plan'
		},
		{
			id: 'stock:comp-a',
			partId: 'part:comp-a',
			quantityOnHand: 40,
			quantityAllocated: 10,
			quantityAvailable: 30,
			asOfDate: '2026-04-01',
			sourceLayer: 'committed-plan'
		}
	],
	salesOrders: [
		{
			id: 'so:1001',
			orderNumber: 'SO-1001',
			customerName: 'Internal Demo',
			status: 'open',
			sourceLayer: 'committed-plan',
			lines: [
				{
					id: 'so-line:1001:1',
					partId: 'part:fg-1000',
					quantity: 5,
					dueDate: '2026-04-12'
				}
			]
		},
		{
			id: 'so:1002',
			orderNumber: 'SO-1002',
			customerName: 'Internal Demo',
			status: 'open',
			sourceLayer: 'committed-plan',
			lines: [
				{
					id: 'so-line:1002:1',
					partId: 'part:fg-1000',
					quantity: 7,
					dueDate: '2026-04-19'
				}
			]
		}
	],
	committedBuildOrders: [],
	projectedDemandEntries: [
		{
			id: 'projection:fg-1000:2026-W15',
			scenarioId: 'scenario:baseline',
			partId: 'part:fg-1000',
			bucketKey: '2026-W15',
			quantity: 4,
			note: 'Manual weekly demand projection'
		},
		{
			id: 'projection:fg-1000:2026-W16',
			scenarioId: 'scenario:baseline',
			partId: 'part:fg-1000',
			bucketKey: '2026-W16',
			quantity: 3,
			note: 'Manual weekly demand projection'
		},
		{
			id: 'projection:fg-1000:2026-W17',
			scenarioId: 'scenario:baseline',
			partId: 'part:fg-1000',
			bucketKey: '2026-W17',
			quantity: 0,
			note: 'Manual weekly demand projection'
		},
		{
			id: 'projection:fg-1000:2026-W18',
			scenarioId: 'scenario:baseline',
			partId: 'part:fg-1000',
			bucketKey: '2026-W18',
			quantity: 0,
			note: 'Manual weekly demand projection'
		}
	]
};
