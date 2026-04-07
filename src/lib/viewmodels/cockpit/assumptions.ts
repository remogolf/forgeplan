import type { Scenario } from '$lib/domain/planning/scenario';

export interface AssumptionEntry {
	key: string;
	label: string;
	isOverride: boolean;
	currentValue: number | string | null;
	baselineValue: number | string | null;
}

export interface AssumptionSummaryViewModel {
	assumptions: AssumptionEntry[];
	hasOverrides: boolean;
}

export function buildAssumptionSummaryViewModel(input: {
	baseline: Scenario;
	current: Scenario;
}): AssumptionSummaryViewModel {
	const { baseline, current } = input;
	const assumptions: AssumptionEntry[] = [];

	// Default capacity
	assumptions.push({
		key: 'capacity:default',
		label: 'Default Capacity',
		isOverride: current.defaultCapacityUnits !== baseline.defaultCapacityUnits,
		currentValue: current.defaultCapacityUnits,
		baselineValue: baseline.defaultCapacityUnits
	});

	// Per-bucket capacity overrides
	const baselineCapByBucket = new Map(
		baseline.capacityOverrides.map((o) => [o.bucketKey, o.availableUnits])
	);
	for (const override of current.capacityOverrides) {
		const baselineVal = baselineCapByBucket.get(override.bucketKey) ?? null;
		assumptions.push({
			key: `capacity:${override.bucketKey}`,
			label: `Capacity ${override.bucketKey}`,
			isOverride: override.availableUnits !== baselineVal,
			currentValue: override.availableUnits,
			baselineValue: baselineVal
		});
	}

	// Lead time overrides
	const baselineLTMap = new Map(
		baseline.leadTimeOverrides.map((o) => [
			`${o.subjectType}:${o.subjectId}`,
			o.leadTimeDays
		])
	);
	for (const override of current.leadTimeOverrides) {
		const mapKey = `${override.subjectType}:${override.subjectId}`;
		const baselineVal = baselineLTMap.get(mapKey) ?? null;
		assumptions.push({
			key: `lead-time:${override.subjectType}:${override.subjectId}`,
			label: `Lead Time: ${override.label ?? override.subjectId}`,
			isOverride: override.leadTimeDays !== baselineVal,
			currentValue: override.leadTimeDays,
			baselineValue: baselineVal
		});
	}

	// Quantity rules
	const baselineQRMap = new Map(
		baseline.quantityRules.map((r) => [r.partId, r])
	);
	for (const rule of current.quantityRules) {
		const baselineRule = baselineQRMap.get(rule.partId);
		const changed =
			rule.minimumOrderQuantity !== (baselineRule?.minimumOrderQuantity ?? null) ||
			rule.orderMultiple !== (baselineRule?.orderMultiple ?? null) ||
			rule.lotSize !== (baselineRule?.lotSize ?? null);
		assumptions.push({
			key: `quantity-rule:${rule.partId}`,
			label: `Quantity Rule: ${rule.partId}`,
			isOverride: changed,
			currentValue: rule.minimumOrderQuantity ?? null,
			baselineValue: baselineRule?.minimumOrderQuantity ?? null
		});
	}

	return {
		assumptions,
		hasOverrides: assumptions.some((a) => a.isOverride)
	};
}
