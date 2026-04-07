import { describe, it, expect } from 'vitest';
import { buildCommittedDataSyncStatus } from '$lib/services/committed-data/sync-status';
import { buildAssumptionSummaryViewModel } from '$lib/viewmodels/cockpit/assumptions';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { ISODateTimeString } from '$lib/types/common';

describe('Trust & Freshness ViewModels', () => {
	describe('buildCommittedDataSyncStatus', () => {
		const now = new Date('2026-04-01T12:00:00Z');
		
		it('should mark as stale if baseline is too old', () => {
			const status = buildCommittedDataSyncStatus({
				currentState: 'success',
				source: 'live',
				lastAttemptedAt: '2026-04-01T11:00:00Z' as ISODateTimeString,
				lastSuccessfulSyncAt: '2026-04-01T11:00:00Z' as ISODateTimeString,
				baselineGeneratedAt: '2026-04-01T11:00:00Z' as ISODateTimeString,
				baselineFingerprint: 'f1',
				now,
				staleAfterMinutes: 30
			});

			expect(status.isStale).toBe(true);
			expect(status.staleReason).toBe('aged-baseline');
		});

		it('should mark as stale if sync failed but using cache', () => {
			const status = buildCommittedDataSyncStatus({
				currentState: 'failed',
				source: 'cached',
				lastAttemptedAt: '2026-04-01T11:55:00Z' as ISODateTimeString,
				lastSuccessfulSyncAt: '2026-04-01T11:00:00Z' as ISODateTimeString,
				baselineGeneratedAt: '2026-04-01T11:00:00Z' as ISODateTimeString,
				baselineFingerprint: 'f1',
				now,
				staleAfterMinutes: 60
			});

			expect(status.isStale).toBe(true);
			expect(status.staleReason).toBe('sync-failed-using-cache');
		});
	});

	describe('buildAssumptionSummaryViewModel', () => {
		const mockBaseline: Partial<Scenario> = {
			id: 's1',
			defaultCapacityUnits: 10,
			capacityOverrides: [],
			leadTimeOverrides: [],
			quantityRules: []
		};

		const mockCurrent: Partial<Scenario> = {
			id: 's1',
			defaultCapacityUnits: 12, // Override
			capacityOverrides: [
				{ bucketKey: '2026-W1' as import('$lib/types/common').DayBucketKey, availableUnits: 5, resourceId: 'r1', resourceLabel: 'R1', notes: null }
			],
			leadTimeOverrides: [
				{ subjectType: 'finished-good', subjectId: 'p1', leadTimeDays: 14, label: 'Part 1', partId: 'p1', supplierId: null }
			],
			quantityRules: [
				{ partId: 'p2', minimumOrderQuantity: 50, orderMultiple: null, lotSize: null }
			]
		};

		it('should identify capacity overrides', () => {
			const result = buildAssumptionSummaryViewModel({
				baseline: mockBaseline as Scenario,
				current: mockCurrent as Scenario
			});

			const defaultCap = result.assumptions.find(a => a.key === 'capacity:default');
			expect(defaultCap?.isOverride).toBe(true);
			expect(defaultCap?.currentValue).toBe(12);
			expect(defaultCap?.baselineValue).toBe(10);

			const bucketCap = result.assumptions.find(a => a.key === 'capacity:2026-W1');
			expect(bucketCap?.isOverride).toBe(true);
			expect(bucketCap?.currentValue).toBe(5);
		});

		it('should identify lead time overrides', () => {
			const result = buildAssumptionSummaryViewModel({
				baseline: mockBaseline as Scenario,
				current: mockCurrent as Scenario
			});

			const lt = result.assumptions.find(a => a.key === 'lead-time:finished-good:p1');
			expect(lt?.isOverride).toBe(true);
			expect(lt?.currentValue).toBe(14);
		});
	});
});
