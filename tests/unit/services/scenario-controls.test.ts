import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { resolveLeadTimesForScenario } from '$lib/services/scenarios/scenario-controls';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';

describe('resolveLeadTimesForScenario', () => {
	it('prefers scenario supplier-part overrides over baseline lead times', () => {
		const supplierParts: SupplierPart[] = [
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
		];
		const baselineLeadTimes: LeadTimeInfo[] = [
			{
				id: 'lead-time:1',
				partId: 'part:comp-a',
				supplierPartId: 'supplier-part:comp-a',
				supplierId: 'supplier:main',
				leadTimeDays: 21,
				sourceType: 'supplier-part-parameter',
				isValid: true,
				isAmbiguous: false,
				sourceTrace: {
					system: 'inventree',
					recordType: 'parameter',
					recordId: 1
				}
			}
		];
		const scenario = {
			...baselineScenarioSeed.scenario,
			leadTimeOverrides: [
				{
					subjectType: 'supplier-part' as const,
					subjectId: 'supplier-part:comp-a',
					partId: 'part:comp-a',
					supplierId: 'supplier:main',
					label: 'COMP-A-SUP',
					leadTimeDays: 14
				}
			]
		};

		const result = resolveLeadTimesForScenario({
			scenario,
			baselineLeadTimes,
			supplierParts
		});

		expect(result[0]).toMatchObject({
			supplierPartId: 'supplier-part:comp-a',
			leadTimeDays: 14,
			isValid: true
		});
	});
});
