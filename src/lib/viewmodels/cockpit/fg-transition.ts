import type { Part } from '$lib/domain/inventory/part';
import type { FGPlan, FGPlanBucket } from '$lib/domain/planning/fg-plan';

export interface FGTransitionMetric {
	id: string;
	label: string;
	value: string;
}

export interface FGTransitionViewModel {
	key: string;
	partLabel: string;
	rows: FGPlanBucket[];
	maxQuantity: number;
	metrics: FGTransitionMetric[];
}

export function buildFGTransitionViewModel(input: {
	fgPlan: FGPlan | null;
	part: Part | null;
}): FGTransitionViewModel | null {
	if (!input.fgPlan) {
		return null;
	}

	const { fgPlan, part } = input;
	const partLabel = part ? `${part.sku} ${part.name}` : fgPlan.partId;

	const totalRequiredBuild = fgPlan.buckets.reduce(
		(sum, bucket) => sum + bucket.requiredBuildQuantity,
		0
	);
	const shortBuckets = fgPlan.buckets.filter((b) => b.shortage > 0);
	const firstShortageBucketKey = shortBuckets[0]?.bucketKey ?? null;

	const maxQuantity = fgPlan.buckets.reduce((max, bucket) => {
		const supplyStack = bucket.openingStock + bucket.incomingSupply + bucket.requiredBuildQuantity;
		return Math.max(max, supplyStack, bucket.demand);
	}, 0);

	const metrics: FGTransitionMetric[] = [
		{
			id: 'required-build',
			label: 'Required Build',
			value: String(totalRequiredBuild)
		},
		{
			id: 'short-buckets',
			label: 'Short Buckets',
			value: String(shortBuckets.length)
		},
		{
			id: 'first-shortage',
			label: 'First Shortage',
			value: firstShortageBucketKey ?? 'None'
		}
	];

	return {
		key: `fg:${fgPlan.partId}`,
		partLabel,
		rows: fgPlan.buckets,
		maxQuantity,
		metrics
	};
}
