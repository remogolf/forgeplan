import type { Part } from '$lib/domain/inventory/part';
import type { ComponentPlan } from '$lib/domain/planning/component-plan';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';
import type { POPlan, POPlanRecommendation } from '$lib/domain/planning/po-plan';
import type { QuantityRuleApplication } from '$lib/domain/planning/rules';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type { SupplierPart } from '$lib/domain/suppliers/supplier-part';
import type { QuantityRule } from '$lib/types/common';
import { addDays, compareISODate } from '$lib/utils/dates';
import { applyQuantityRule } from '$lib/services/planning/rules';

export interface POSchedulerInput {
	scenario: Scenario;
	componentPlans: ComponentPlan[];
	parts: Part[];
	supplierParts: SupplierPart[];
	leadTimes: LeadTimeInfo[];
}

export interface POSchedulerOutput {
	purchasePlans: POPlan[];
	issues: PlanningIssue[];
}

interface SupplierSelection {
	supplierPart: SupplierPart | null;
	leadTime: LeadTimeInfo | null;
	delayReason: POPlanRecommendation['delayReason'];
	delayReasons: POPlanRecommendation['delayReasons'];
}

function uniqueDelayReasons(
	reasons: Array<Exclude<POPlanRecommendation['delayReason'], null>>
): Array<Exclude<POPlanRecommendation['delayReason'], null>> {
	return [...new Set(reasons)];
}

function rankDelayReason(
	delayReasons: Array<Exclude<POPlanRecommendation['delayReason'], null>>
): POPlanRecommendation['delayReason'] {
	const priority: Array<Exclude<POPlanRecommendation['delayReason'], null>> = [
		'missing-supplier-part',
		'missing-supplier-lead-time',
		'supplier-lead-time',
		'late-po-release',
		'manual-review'
	];

	for (const candidate of priority) {
		if (delayReasons.includes(candidate)) {
			return candidate;
		}
	}

	return delayReasons[0] ?? null;
}

function findQuantityRule(scenario: Scenario, partId: string): QuantityRule | undefined {
	return scenario.quantityRules.find((rule) => rule.partId === partId);
}

function selectSupplierOption(
	part: Part | undefined,
	supplierParts: SupplierPart[],
	leadTimes: LeadTimeInfo[]
): SupplierSelection {
	if (supplierParts.length === 0) {
		return {
			supplierPart: null,
			leadTime: null,
			delayReason: 'missing-supplier-part',
			delayReasons: ['missing-supplier-part']
		};
	}

	const chosenSupplierPart =
		supplierParts.find((supplierPart) => supplierPart.id === part?.defaultSupplierPartId) ??
		(supplierParts.length === 1 ? supplierParts[0] : null);

	if (!chosenSupplierPart) {
		return {
			supplierPart: null,
			leadTime: null,
			delayReason: 'missing-supplier-part',
			delayReasons: ['missing-supplier-part', 'manual-review']
		};
	}

	const matchingLeadTimes = leadTimes.filter(
		(leadTime) => leadTime.supplierPartId === chosenSupplierPart.id
	);
	const validLeadTime =
		matchingLeadTimes.find((leadTime) => leadTime.isValid && !leadTime.isAmbiguous) ?? null;

	if (!validLeadTime) {
		return {
			supplierPart: chosenSupplierPart,
			leadTime: null,
			delayReason: 'missing-supplier-lead-time',
			delayReasons: ['missing-supplier-lead-time']
		};
	}

	return {
		supplierPart: chosenSupplierPart,
		leadTime: validLeadTime,
		delayReason: null,
		delayReasons: []
	};
}

export function schedulePurchaseOrders(input: POSchedulerInput): POSchedulerOutput {
	const partById = new Map(input.parts.map((part) => [part.id, part]));
	const supplierPartsByPartId = new Map<string, SupplierPart[]>();
	const leadTimesByPartId = new Map<string, LeadTimeInfo[]>();
	const purchasePlans: POPlan[] = [];
	const issues: PlanningIssue[] = [];

	for (const supplierPart of input.supplierParts) {
		const existing = supplierPartsByPartId.get(supplierPart.partId) ?? [];
		existing.push(supplierPart);
		supplierPartsByPartId.set(supplierPart.partId, existing);
	}

	for (const leadTime of input.leadTimes) {
		const existing = leadTimesByPartId.get(leadTime.partId) ?? [];
		existing.push(leadTime);
		leadTimesByPartId.set(leadTime.partId, existing);
	}

	for (const componentPlan of input.componentPlans) {
		const part = partById.get(componentPlan.componentPartId);
		const supplierOptions = supplierPartsByPartId.get(componentPlan.componentPartId) ?? [];
		const leadTimeOptions = leadTimesByPartId.get(componentPlan.componentPartId) ?? [];
		const quantityRule = findQuantityRule(input.scenario, componentPlan.componentPartId);

		const recommendations = componentPlan.lines
			.filter((line) => line.requiredPurchaseQuantity > 0)
			.map((line) => {
				const supplierSelection = selectSupplierOption(part, supplierOptions, leadTimeOptions);
				const requiredReceiptDate = line.requiredDate;
				const supplierLeadTimeDays = supplierSelection.leadTime?.leadTimeDays ?? null;
				const orderReleaseDate =
					supplierLeadTimeDays !== null
						? addDays(requiredReceiptDate, -supplierLeadTimeDays)
						: null;
				const lateRelease =
					orderReleaseDate !== null &&
					compareISODate(orderReleaseDate, input.scenario.horizon.startDate) < 0 &&
					!input.scenario.policyFlags.allowPastDuePurchaseReleases;
				const projectedReceiptDate =
					supplierLeadTimeDays !== null
						? lateRelease
							? addDays(input.scenario.horizon.startDate, supplierLeadTimeDays)
							: requiredReceiptDate
						: null;
				const delayReasons = [...supplierSelection.delayReasons];

				if (
					projectedReceiptDate !== null &&
					compareISODate(projectedReceiptDate, requiredReceiptDate) > 0
				) {
					delayReasons.push('supplier-lead-time');
				}

				if (lateRelease) {
					delayReasons.push('late-po-release');
				}

				const normalizedDelayReasons = uniqueDelayReasons(delayReasons);
				const delayReason = rankDelayReason(normalizedDelayReasons);
				const feasibilityStatus =
					supplierSelection.delayReason === 'missing-supplier-part' ||
					supplierSelection.delayReason === 'missing-supplier-lead-time'
						? 'infeasible'
						: lateRelease
							? 'at-risk'
							: 'feasible';

				const recommendation = {
					id: `po-plan:${componentPlan.componentPartId}:${line.bucketKey}`,
					partId: componentPlan.componentPartId,
					supplierPartId: supplierSelection.supplierPart?.id ?? null,
					supplierId: supplierSelection.supplierPart?.supplierId ?? null,
					supplierName: supplierSelection.supplierPart?.supplierName ?? null,
					shortageQuantity: line.shortage,
					quantity: line.requiredPurchaseQuantity,
					requiredReceiptDate,
					projectedReceiptDate,
					orderReleaseDate,
					supplierLeadTimeDays,
					quantityRule,
					quantityRuleApplications: applyQuantityRule(line.shortage, quantityRule).applications,
					feasibilityStatus,
					delayReason,
					delayReasons: normalizedDelayReasons,
					relatedBuildOrderIds: line.sourceBuildOrderIds,
					relatedSalesOrderIds: line.relatedSalesOrderIds,
					sourceShortageBucketKeys: [line.bucketKey]
				} satisfies POPlanRecommendation;

				if (delayReason) {
					issues.push({
						id: `planning-issue:${recommendation.id}`,
						severity: recommendation.feasibilityStatus === 'infeasible' ? 'error' : 'warning',
						code: delayReason,
						message: `Purchase recommendation ${recommendation.id} needs review because ${delayReason}.`,
						partId: recommendation.partId,
						purchaseRecommendationId: recommendation.id,
						salesOrderIds: recommendation.relatedSalesOrderIds
					});
				}

				return recommendation;
			});

		purchasePlans.push({
			scenarioId: input.scenario.id,
			partId: componentPlan.componentPartId,
			recommendations
		});
	}

	for (const purchasePlan of purchasePlans) {
		purchasePlan.recommendations.sort((left, right) => {
			const dateComparison = compareISODate(left.requiredReceiptDate, right.requiredReceiptDate);

			if (dateComparison !== 0) {
				return dateComparison;
			}

			return left.id.localeCompare(right.id);
		});
	}

	return {
		purchasePlans,
		issues
	};
}
