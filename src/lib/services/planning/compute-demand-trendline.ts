import type { HistoricalDemandBucket } from '$lib/domain/planning/demand';
import type { DayBucketKey } from '$lib/types/common';

export interface DemandTrend {
	slope: number;
	intercept: number;
	/** Number of data points used for the regression. */
	sampleCount: number;
}

/**
 * Ordinary least-squares linear regression over historical demand buckets.
 * x = bucket index (0-based, oldest first), y = actualQuantity.
 * Returns null when there are fewer than 2 non-zero data points.
 */
export function computeTrendline(buckets: HistoricalDemandBucket[]): DemandTrend | null {
	const n = buckets.length;

	if (n < 2) {
		return null;
	}

	let sumX = 0;
	let sumY = 0;
	let sumXY = 0;
	let sumX2 = 0;

	for (let i = 0; i < n; i++) {
		const x = i;
		const y = buckets[i].actualQuantity;
		sumX += x;
		sumY += y;
		sumXY += x * y;
		sumX2 += x * x;
	}

	const denominator = n * sumX2 - sumX * sumX;

	if (denominator === 0) {
		// All x values are the same — flat line at the mean.
		return {
			slope: 0,
			intercept: sumY / n,
			sampleCount: n
		};
	}

	const slope = (n * sumXY - sumX * sumY) / denominator;
	const intercept = (sumY - slope * sumX) / n;

	return { slope, intercept, sampleCount: n };
}

/**
 * Projects trendline values into future week bucket keys.
 * The x-axis continues from the end of the historical series.
 * Values are clamped to ≥ 0 and rounded to nearest whole number.
 */
export function projectTrendlineValues(
	trend: DemandTrend,
	futureBucketKeys: DayBucketKey[]
): Map<DayBucketKey, number> {
	const result = new Map<DayBucketKey, number>();

	for (let i = 0; i < futureBucketKeys.length; i++) {
		const x = trend.sampleCount + i;
		const rawValue = trend.slope * x + trend.intercept;
		result.set(futureBucketKeys[i], Math.max(0, Math.round(rawValue)));
	}

	return result;
}

export interface TrendlineChartPoint {
	/** 0–100 percent across the full chart (historical + future combined). */
	xPercent: number;
	/** 0–100 percent from top (0 = top, 100 = bottom baseline). */
	yPercent: number;
}

/**
 * Builds SVG polyline points for the trendline spanning historical + future buckets.
 * xPercent is relative to the combined width (historical buckets on the left, future on the right).
 */
export function buildTrendlinePoints(
	historicalBuckets: HistoricalDemandBucket[],
	futureBucketKeys: DayBucketKey[],
	trend: DemandTrend,
	maxQuantity: number
): TrendlineChartPoint[] {
	const totalBuckets = historicalBuckets.length + futureBucketKeys.length;

	if (totalBuckets === 0 || maxQuantity <= 0) {
		return [];
	}

	const points: TrendlineChartPoint[] = [];

	for (let i = 0; i < totalBuckets; i++) {
		const xPercent = totalBuckets <= 1 ? 50 : (i / (totalBuckets - 1)) * 100;
		// x for regression: historical use their original index, future continue from there
		const regressionX = i < historicalBuckets.length ? i : trend.sampleCount + (i - historicalBuckets.length);
		const rawValue = trend.slope * regressionX + trend.intercept;
		const clampedValue = Math.max(0, rawValue);
		const yPercent = 100 - (clampedValue / maxQuantity) * 100;

		points.push({ xPercent, yPercent });
	}

	return points;
}

export function trendlinePointsToSvg(points: TrendlineChartPoint[]): string {
	return points.map((p) => `${p.xPercent},${p.yPercent}`).join(' ');
}
