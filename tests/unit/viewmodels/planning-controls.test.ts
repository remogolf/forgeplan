import { describe, expect, it } from 'vitest';
import { baselineScenarioSeed } from '$lib/mock/baseline-scenario';
import { buildPlanningControlsViewModel } from '$lib/viewmodels/cockpit/planning-controls';
import { initialScenarioStoreState } from '$lib/stores/scenario.store';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type { Scenario } from '$lib/domain/planning/scenario';

describe('buildPlanningControlsViewModel', () => {
	it('maps baseline and override values for capacity, lead time, quantity rules, and saved scenarios', () => {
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
				id: 'lead-time:comp-a',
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
		const currentScenario: Scenario = {
			...baselineScenarioSeed.scenario,
			defaultCapacityUnits: 6,
			capacityOverrides: [
				{
					resourceId: 'wc:assembly',
					resourceLabel: 'Assembly Cell',
					bucketKey: '2026-W16' as const,
					availableUnits: 2
				}
			],
			capacityAssumptions: [
				{
					resourceId: 'wc:assembly',
					resourceLabel: 'Assembly Cell',
					bucketKey: '2026-W15' as const,
					availableUnits: 6
				},
				{
					resourceId: 'wc:assembly',
					resourceLabel: 'Assembly Cell',
					bucketKey: '2026-W16' as const,
					availableUnits: 2
				},
				{
					resourceId: 'wc:assembly',
					resourceLabel: 'Assembly Cell',
					bucketKey: '2026-W17' as const,
					availableUnits: 6
				},
				{
					resourceId: 'wc:assembly',
					resourceLabel: 'Assembly Cell',
					bucketKey: '2026-W18' as const,
					availableUnits: 6
				}
			],
			leadTimeOverrides: [
				{
					subjectType: 'finished-good' as const,
					subjectId: 'part:fg-1000',
					partId: 'part:fg-1000',
					supplierId: null,
					label: 'FG-1000',
					leadTimeDays: 10
				},
				{
					subjectType: 'supplier-part' as const,
					subjectId: 'supplier-part:comp-a',
					partId: 'part:comp-a',
					supplierId: 'supplier:main',
					label: 'COMP-A-SUP',
					leadTimeDays: 14
				}
			],
			leadTimeAssumptions: [
				{
					subjectType: 'finished-good' as const,
					subjectId: 'part:fg-1000',
					leadTimeDays: 10,
					source: 'manual' as const
				}
			],
			quantityRules: [
				{
					partId: 'part:comp-a',
					minimumOrderQuantity: 25,
					orderMultiple: 5,
					lotSize: 10
				}
			]
		};

		const model = buildPlanningControlsViewModel({
			baselineScenario: baselineScenarioSeed.scenario,
			currentScenario,
			baselineLeadTimes,
			supplierParts,
			parts: baselineScenarioSeed.parts,
			boms: [baselineScenarioSeed.bom],
			state: {
				...initialScenarioStoreState,
				scenarioDraft: currentScenario,
				hasUnsavedChanges: true,
				lastSavedAt: '2026-04-02T10:00:00Z',
				savedScenarios: [
					{
						id: 'scenario:baseline',
						name: 'Baseline Scenario',
						focusPartId: 'part:fg-1000',
						savedAt: '2026-04-02T10:00:00Z',
						baselineGeneratedAt: '2026-04-01T00:00:00Z'
					},
					{
						id: 'scenario:other',
						name: 'Other Focus',
						focusPartId: 'part:other',
						savedAt: '2026-04-02T11:00:00Z',
						baselineGeneratedAt: '2026-04-01T00:00:00Z'
					}
				],
				baselineMismatchMessage: 'Saved scenario was created against an older committed baseline snapshot.',
				validationIssues: [
					{
						key: 'capacity:2026-W16',
						message: 'Capacity override must be a whole number.'
					}
				]
			}
		});

		expect(model.header.hasUnsavedChanges).toBe(true);
		expect(model.header.savedScenarioCount).toBe(1);
		expect(model.capacity.isDefaultOverridden).toBe(true);
		expect(model.capacity.rows.find((row) => row.bucketKey === '2026-W16')).toMatchObject({
			baselineUnits: 4,
			overrideUnits: 2,
			effectiveUnits: 2,
			isOverridden: true,
			errorMessage: 'Capacity override must be a whole number.'
		});
		expect(model.leadTimes.rows.find((row) => row.subjectType === 'finished-good')).toMatchObject({
			baselineDays: 7,
			overrideDays: 10,
			effectiveDays: 10,
			isOverridden: true
		});
		expect(model.leadTimes.rows.find((row) => row.subjectId === 'supplier-part:comp-a')).toMatchObject({
			baselineDays: 21,
			overrideDays: 14,
			effectiveDays: 14,
			isOverridden: true
		});
		expect(model.quantityRules.rows.find((row) => row.partId === 'part:comp-a')).toMatchObject({
			baselineMinimumOrderQuantity: 20,
			overrideMinimumOrderQuantity: 25,
			effectiveOrderMultiple: 5,
			effectiveLotSize: 10,
			isOverridden: true
		});
		expect(model.persistence.savedScenarios).toHaveLength(1);
	});
});
