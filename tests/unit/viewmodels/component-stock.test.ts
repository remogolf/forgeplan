import { describe, expect, it } from 'vitest';
import { buildComponentStockChartViewModel } from '$lib/viewmodels/cockpit/component-stock';
import type { ComponentPlan, ComponentPlanLine } from '$lib/domain/planning/component-plan';
import type { Part } from '$lib/domain/inventory/part';

const TODAY = '2026-04-14' as const;

function makeLine(overrides: Partial<ComponentPlanLine> = {}): ComponentPlanLine {
	return {
		id: 'line:1',
		componentPartId: 'part:comp-001',
		parentPartId: 'part:fg-1000',
		bucketKey: '2026-W16',
		startDate: '2026-04-13',
		endDate: '2026-04-19',
		grossDemand: 0,
		openingStock: 0,
		incomingCommittedSupply: 0,
		shortage: 0,
		requiredPurchaseQuantity: 0,
		closingStock: 0,
		requiredDate: '2026-04-19',
		netAvailabilityStatus: 'covered-on-time',
		sourceBuildOrderIds: [],
		relatedSalesOrderIds: [],
		relatedPurchaseOrderIds: [],
		sourceBucketKey: '2026-W16',
		...overrides
	};
}

function makePlan(lines: ComponentPlanLine[]): ComponentPlan {
	return {
		scenarioId: 'scenario:1',
		componentPartId: 'part:comp-001',
		lines
	};
}

const compPart: Part = {
	id: 'part:comp-001',
	sku: 'COMP-001',
	name: 'Resistor 100R',
	type: 'component',
	procurementType: 'purchase',
	defaultUom: 'pcs'
};

const fgPart: Part = {
	id: 'part:fg-1000',
	sku: 'FG-1000',
	name: 'Finished Good',
	type: 'finished-good',
	procurementType: 'manufacture',
	defaultUom: 'ea'
};

const partById = new Map<string, Part>([
	['part:comp-001', compPart],
	['part:fg-1000', fgPart]
]);

describe('buildComponentStockChartViewModel', () => {
	it('marks past buckets correctly based on today', () => {
		const plan = makePlan([
			makeLine({
				id: 'line:past',
				bucketKey: '2026-W14',
				startDate: '2026-03-30',
				endDate: '2026-04-05',
				grossDemand: 10
			}),
			makeLine({
				id: 'line:current',
				bucketKey: '2026-W16',
				startDate: '2026-04-13',
				endDate: '2026-04-19',
				grossDemand: 10
			}),
			makeLine({
				id: 'line:future',
				bucketKey: '2026-W18',
				startDate: '2026-04-27',
				endDate: '2026-05-03',
				grossDemand: 10
			})
		]);

		const vm = buildComponentStockChartViewModel(plan, partById, TODAY);

		expect(vm.buckets[0].isPast).toBe(true);
		expect(vm.buckets[0].isCurrent).toBe(false);
		expect(vm.buckets[1].isPast).toBe(false);
		expect(vm.buckets[1].isCurrent).toBe(true);
		expect(vm.buckets[2].isPast).toBe(false);
		expect(vm.buckets[2].isCurrent).toBe(false);
	});

	it('floors committedClosingStock at 0 when demand exceeds committed supply', () => {
		const plan = makePlan([
			makeLine({
				openingStock: 2,
				incomingCommittedSupply: 3,
				grossDemand: 10,
				requiredPurchaseQuantity: 0
			})
		]);

		const vm = buildComponentStockChartViewModel(plan, partById, TODAY);

		expect(vm.buckets[0].committedClosingStock).toBe(0);
	});

	it('fullClosingStock exceeds committedClosingStock when plannedInbound is positive', () => {
		const plan = makePlan([
			makeLine({
				openingStock: 0,
				incomingCommittedSupply: 5,
				grossDemand: 10,
				requiredPurchaseQuantity: 8
			})
		]);

		const vm = buildComponentStockChartViewModel(plan, partById, TODAY);

		// committedClosingStock = max(0+5-10, 0) = 0
		// fullClosingStock      = max(0+5+8-10, 0) = 3
		expect(vm.buckets[0].committedClosingStock).toBe(0);
		expect(vm.buckets[0].fullClosingStock).toBe(3);
		expect(vm.buckets[0].fullClosingStock).toBeGreaterThan(vm.buckets[0].committedClosingStock);
	});

	it('maxQuantity equals the largest supply stack across all buckets', () => {
		const plan = makePlan([
			makeLine({
				id: 'line:a',
				openingStock: 5,
				incomingCommittedSupply: 3,
				grossDemand: 2,
				requiredPurchaseQuantity: 0
			}),
			makeLine({
				id: 'line:b',
				bucketKey: '2026-W17',
				startDate: '2026-04-20',
				endDate: '2026-04-26',
				openingStock: 10,
				incomingCommittedSupply: 6,
				grossDemand: 4,
				requiredPurchaseQuantity: 2
			})
		]);

		const vm = buildComponentStockChartViewModel(plan, partById, TODAY);

		// Line a: stack = 5+3+0 = 8, demand = 2, max(max, 8, 2) = 8
		// Line b: stack = 10+6+2 = 18, demand = 4, max(8, 18, 4) = 18
		expect(vm.maxQuantity).toBe(18);
	});

	it('uses partById labels when available', () => {
		const plan = makePlan([makeLine({ grossDemand: 1 })]);

		const vm = buildComponentStockChartViewModel(plan, partById, TODAY);

		expect(vm.partLabel).toBe('COMP-001 Resistor 100R');
		expect(vm.parentFGLabel).toBe('FG-1000 Finished Good');
	});
});
