import type { CommittedDataFoundation } from '$lib/services/committed-data/load-committed-foundation';
import { createMaterialPlanningSeed } from '$lib/services/planning/create-material-planning-seed';
import { resolveLeadTimesForScenario } from '$lib/services/scenarios/scenario-controls';
import type { EntityId } from '$lib/types/common';
import type { DemandProjectionEntry } from '$lib/domain/planning/demand';
import type { Scenario } from '$lib/domain/planning/scenario';
import type { RawPlanningInputsState } from '$lib/planning/models/state-graph';
import type { PlanningIssue } from '$lib/domain/planning/planning-issue';

export function buildRawPlanningInputsState(
	foundation: CommittedDataFoundation,
	options: {
		focusPartId?: EntityId | null;
		scenario?: Scenario | null;
		projectedDemandEntries?: DemandProjectionEntry[];
	} = {}
): RawPlanningInputsState {
	const seed = createMaterialPlanningSeed(foundation, options.focusPartId);

	if (!seed.focusPart || !seed.scenario || !seed.focusPartId) {
		return {
			focusOptions: seed.focusOptions,
			focusPartId: null,
			focusPart: null,
			scenario: null,
			projectedDemandEntries: [],
			parts: foundation.parts,
			boms: [],
			stockPositions: [],
			committedSalesOrders: [],
			committedBuildOrders: [],
			committedPurchaseOrders: [],
			supplierParts: [],
			leadTimes: [],
			issues: []
		};
	}

	const scenario = options.scenario ?? seed.scenario;
	const projectedDemandEntries =
		options.projectedDemandEntries?.length ? options.projectedDemandEntries : seed.projectedDemandEntries;
	const focusBom = foundation.boms.find((bom) => bom.parentPartId === seed.focusPartId) ?? null;
	const componentPartIds = new Set(focusBom?.lines.map((line) => line.componentPartId) ?? []);
	const committedSalesOrders = foundation.salesOrders
		.map((salesOrder) => ({
			...salesOrder,
			lines: salesOrder.lines.filter((line) => line.partId === seed.focusPartId)
		}))
		.filter((salesOrder) => salesOrder.lines.length > 0);
	const stockPositions = foundation.stockPositions.filter((stockPosition) => {
		if (stockPosition.partId === seed.focusPartId) {
			return true;
		}

		return componentPartIds.has(stockPosition.partId);
	});
	const committedBuildOrders = foundation.buildOrders.filter(
		(buildOrder) => buildOrder.partId === seed.focusPartId
	);
	const supplierParts = foundation.supplierParts.filter((supplierPart) =>
		componentPartIds.has(supplierPart.partId)
	);
	const leadTimes = resolveLeadTimesForScenario({
		scenario,
		baselineLeadTimes: foundation.leadTimes,
		supplierParts
	});

	// Map normalization issues to planning issues
	const issues: PlanningIssue[] = foundation.issues.map((issue) => ({
		id: `planning-issue:normalization:${issue.scope}:${issue.recordId}`,
		severity: issue.severity,
		code: 'manual-review' as Exclude<import('$lib/types/common').DelayReasonCode, 'none'>,
		message: `Data quality issue in ${issue.scope}: ${issue.message}`
	}));

	const committedPurchaseOrders = foundation.purchaseOrders
		.map((purchaseOrder) => ({
			...purchaseOrder,
			lines: purchaseOrder.lines.filter((line) => componentPartIds.has(line.partId))
		}))
		.filter((purchaseOrder) => purchaseOrder.lines.length > 0);

	return {
		focusOptions: seed.focusOptions,
		focusPartId: seed.focusPartId,
		focusPart: seed.focusPart,
		scenario,
		projectedDemandEntries,
		parts: foundation.parts,
		boms: focusBom ? [focusBom] : [],
		stockPositions,
		committedSalesOrders,
		committedBuildOrders,
		committedPurchaseOrders,
		supplierParts,
		leadTimes,
		issues
	};
}
