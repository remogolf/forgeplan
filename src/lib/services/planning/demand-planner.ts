import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type {
	DemandProjectionEntry,
	DemandSignal,
	DemandTimeline
} from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import { compareISODate } from '$lib/utils/dates';
import { coerceNonNegativeQuantity } from '$lib/utils/numbers';

export interface DemandPlannerInput {
	scenario: Scenario;
	committedSalesOrders: SalesOrder[];
	projectedDemandEntries: DemandProjectionEntry[];
}

export interface DemandPlannerOutput {
	timelines: DemandTimeline[];
}

export function buildDemandTimelines(input: DemandPlannerInput): DemandPlannerOutput {
	const orderedBuckets = input.scenario.projectionBuckets
		.slice()
		.sort((left, right) => compareISODate(left.startDate, right.startDate));
	const bucketByKey = new Map(orderedBuckets.map((bucket) => [bucket.key, bucket]));
	const firstBucket = orderedBuckets[0] ?? null;
	const partIds = new Set<string>();

	// Only include SOs that are still open (not fulfilled, cancelled, or on-hold)
	const openSalesOrders = input.committedSalesOrders.filter(
		(so) => so.status !== 'fulfilled' && so.status !== 'cancelled'
	);

	for (const salesOrder of openSalesOrders) {
		for (const line of salesOrder.lines) {
			partIds.add(line.partId);
		}
	}

	for (const projection of input.projectedDemandEntries) {
		partIds.add(projection.partId);
	}

	const timelines = Array.from(partIds)
		.sort()
		.map((partId) => {
			const signals: DemandSignal[] = [
				...openSalesOrders.flatMap((salesOrder) =>
					salesOrder.lines.flatMap((line) => {
						if (line.partId !== partId) {
							return [];
						}

						// Find the bucket that contains the due date.
						// If the due date is before the horizon start (overdue), clamp to the
						// first bucket so the demand is still visible rather than silently dropped.
						const inHorizonBucket = orderedBuckets.find(
							(candidate) =>
								compareISODate(candidate.startDate, line.dueDate) <= 0 &&
								compareISODate(line.dueDate, candidate.endDate) <= 0
						);
						const bucket = inHorizonBucket ?? (firstBucket && compareISODate(line.dueDate, firstBucket.startDate) < 0 ? firstBucket : null);

						if (!bucket) {
							return [];
						}

						return [
							{
								id: `demand:committed:${line.id}`,
								scenarioId: input.scenario.id,
								partId,
								bucketKey: bucket.key,
								requiredDate: line.dueDate,
								quantity: coerceNonNegativeQuantity(line.quantity),
								layer: 'committed-plan' as const,
								sourceType: 'committed-sales-order-line' as const,
								sourceId: line.id,
								label: salesOrder.orderNumber,
								salesOrderId: salesOrder.id,
								salesOrderLineId: line.id
							} satisfies DemandSignal
						];
					})
				),
				...input.projectedDemandEntries.flatMap((entry) => {
					if (entry.partId !== partId) {
						return [];
					}

					const bucket = bucketByKey.get(entry.bucketKey);

					if (!bucket) {
						return [];
					}

					return [
						{
							id: `demand:projected:${entry.id}`,
							scenarioId: input.scenario.id,
							partId,
							bucketKey: entry.bucketKey,
							requiredDate: bucket.endDate,
							quantity: coerceNonNegativeQuantity(entry.quantity),
							layer: 'scenario-plan' as const,
							sourceType: 'projected-demand' as const,
							sourceId: entry.id,
							label: `Projection ${entry.bucketKey}`,
							note: entry.note ?? null
						} satisfies DemandSignal
					];
				})
			].sort((left, right) => {
				const dateComparison = compareISODate(left.requiredDate, right.requiredDate);

				if (dateComparison !== 0) {
					return dateComparison;
				}

				if (left.layer === right.layer) {
					return left.id.localeCompare(right.id);
				}

				return left.layer === 'committed-plan' ? -1 : 1;
			});

			const buckets = orderedBuckets.map((bucket) => {
				const bucketSignals = signals.filter((signal) => signal.bucketKey === bucket.key);
				const committedSalesOrderDemand = bucketSignals
					.filter((signal) => signal.layer === 'committed-plan')
					.reduce((total, signal) => total + signal.quantity, 0);
				const projectedSalesOrderDemand = bucketSignals
					.filter((signal) => signal.layer === 'scenario-plan')
					.reduce((total, signal) => total + signal.quantity, 0);

				return {
					bucket,
					committedSalesOrderDemand,
					projectedSalesOrderDemand,
					totalDemand: committedSalesOrderDemand + projectedSalesOrderDemand
				};
			});

			return {
				scenarioId: input.scenario.id,
				partId,
				granularity: input.scenario.horizon.bucketGranularity,
				layers: ['committed-plan', 'scenario-plan'],
				buckets,
				signals
			} satisfies DemandTimeline;
		});

	return { timelines };
}
