import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { buildMaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';
import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';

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
		purchaseOrders: [
			{
				id: 'po:1',
				orderNumber: 'PO-1',
				supplierId: 'supplier:main',
				status: 'placed',
				lines: [
					{
						id: 'po-line:1',
						partId: 'part:comp-a',
						quantity: 10,
						outstandingQuantity: 10,
						requiredReceiptDate: '2026-04-20'
					}
				],
				sourceLayer: 'committed-plan'
			}
		],
		stockPositions: baselineScenarioSeed.stockPositions,
		parts: baselineScenarioSeed.parts,
		boms: [baselineScenarioSeed.bom],
		supplierParts: [
			{
				id: 'supplier-part:comp-a',
				inventreeId: 1,
				partId: 'part:comp-a',
				supplierId: 'supplier:main',
				supplierName: 'Main Supplier',
				sku: 'COMP-A-SUP',
				isActive: true,
				sourceTrace: {
					system: 'inventree',
					recordType: 'supplier-part',
					recordId: 1
				}
			}
		],
		leadTimes: [
			{
				id: 'lead-time:comp-a',
				partId: 'part:comp-a',
				supplierPartId: 'supplier-part:comp-a',
				supplierId: 'supplier:main',
				leadTimeDays: 7,
				rawValue: '7',
				units: 'days',
				templateId: null,
				templateName: null,
				sourceType: 'supplier-part-parameter',
				isValid: true,
				isAmbiguous: false,
				ambiguityReason: null,
				sourceTrace: {
					system: 'inventree',
					recordType: 'parameter',
					recordId: 1
				}
			}
		],
		issues: [],
		capabilityReport: {} as CommittedDataFoundation['capabilityReport']
	};
}

describe('buildMaterialPlanningCockpitView', () => {
	it('produces deterministic output for repeated recalculation with unchanged inputs', () => {
		const foundation = createFoundation();

		const first = buildMaterialPlanningCockpitView(foundation, {
			focusPartId: 'part:fg-1000'
		});
		const second = buildMaterialPlanningCockpitView(foundation, {
			focusPartId: 'part:fg-1000'
		});

		expect(first.summary).toEqual(second.summary);
		expect(first.buildPlan).toEqual(second.buildPlan);
		expect(first.purchasePlans).toEqual(second.purchasePlans);
		expect(first.salesOrderImpact).toEqual(second.salesOrderImpact);
	});
});
