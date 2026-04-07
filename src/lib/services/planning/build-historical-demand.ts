import type { HistoricalDemandBucket, HistoricalDemandSeries } from '$lib/domain/planning/demand';
import type { SalesOrder } from '$lib/domain/orders/sales-order';
import type { EntityId, ISODateString, DayBucketKey } from '$lib/types/common';
import {
	addDays,
	compareISODate,
	toDayBucketKey
} from '$lib/utils/dates';

function bucketDate(order: SalesOrder): ISODateString | null {
	return order.shipmentDate ?? order.targetDate ?? order.creationDate ?? null;
}

function buildEmptyBuckets(
	referenceDate: ISODateString,
	lookbackDays: number
): Map<DayBucketKey, HistoricalDemandBucket> {
	const map = new Map<DayBucketKey, HistoricalDemandBucket>();
	const horizonStart = referenceDate;

	for (let i = lookbackDays; i >= 1; i--) {
		const bucketStart = addDays(horizonStart, -i);
		const key = toDayBucketKey(bucketStart);

		map.set(key, {
			bucketKey: key,
			startDate: bucketStart,
			endDate: bucketStart,
			actualQuantity: 0,
			orderCount: 0
		});
	}

	return map;
}

export function buildHistoricalDemand(
	salesOrders: SalesOrder[],
	partId: EntityId,
	lookbackDays: number,
	referenceDate: ISODateString
): HistoricalDemandSeries {
	const horizonStart = referenceDate;
	const cutoffDate = addDays(horizonStart, -lookbackDays);
	const buckets = buildEmptyBuckets(referenceDate, lookbackDays);
	const orderCountByKey = new Map<DayBucketKey, Set<string>>();

	for (const order of salesOrders) {
		if (order.status !== 'fulfilled') {
			continue;
		}

		const date = bucketDate(order);

		if (!date) {
			continue;
		}

		// Only include orders whose date falls within the lookback window (before referenceDate).
		if (compareISODate(date, cutoffDate) < 0 || compareISODate(date, horizonStart) >= 0) {
			continue;
		}

		const key = toDayBucketKey(date);

		if (!buckets.has(key)) {
			continue;
		}

		for (const line of order.lines) {
			if (line.partId !== partId) {
				continue;
			}

			const shipped = (line.shippedQuantity ?? 0) > 0 ? (line.shippedQuantity ?? 0) : line.quantity;
			const bucket = buckets.get(key)!;
			bucket.actualQuantity += shipped;

			if (!orderCountByKey.has(key)) {
				orderCountByKey.set(key, new Set());
			}

			orderCountByKey.get(key)!.add(order.id);
		}
	}

	// Assign orderCount from the unique order set.
	for (const [key, orderIds] of orderCountByKey) {
		const bucket = buckets.get(key);

		if (bucket) {
			bucket.orderCount = orderIds.size;
		}
	}

	const sortedBuckets = [...buckets.values()].sort((a, b) =>
		compareISODate(a.startDate, b.startDate)
	);

	return {
		partId,
		buckets: sortedBuckets,
		lookbackDays
	};
}
