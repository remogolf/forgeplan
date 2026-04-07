import type { PlanningDashboardViewModel } from '$lib/planning/viewmodels/dashboard';
import type { MaterialPlanningCockpitView } from '$lib/services/planning/build-material-planning-cockpit';
import type { PurchaseOrderStatus } from '$lib/domain/orders/purchase-order';
import type { DelayReasonCode, ISODateString } from '$lib/types/common';
import { minISODate, addDays } from '$lib/utils/dates';
import { formatDelayReasonLabel } from '$lib/viewmodels/cockpit/presentation';
import type { CockpitSelectionPeggingViewModel } from '$lib/viewmodels/cockpit/presentation';

type EntityStatus = 'on-time' | 'delayed' | 'blocked' | 'warning' | 'covered' | 'late' | 'short';

export type CockpitEntityKind =
	| 'sales-order'
	| 'committed-sales-order'
	| 'build-order'
	| 'purchase-recommendation'
	| 'committed-purchase-order'
	| 'component-shortage'
	| 'planning-issue';

export type GanttEventState = 'committed-open' | 'committed-completed' | 'hypothetical';
export type MasterTimelineItemShape = 'bar' | 'milestone';

export interface MasterTimelineTickViewModel {
	key: string;
	label: string;
	leftPercent: number;
	isWeekStart: boolean;
	isMonthStart: boolean;
}

export interface MasterTimelineEventViewModel {
	key: string;
	entityKey: string;
	label: string;
	status: EntityStatus;
	state: GanttEventState;
	startDate: ISODateString;
	endDate: ISODateString;
	shape: MasterTimelineItemShape;
	leftPercent: number;
	widthPercent: number;
}

export interface MasterTimelineRowViewModel {
	id: string;
	label: string;
	type: 'SO' | 'BO' | 'PO' | 'Warning';
	events: MasterTimelineEventViewModel[];
}

export interface MasterTimelineViewModel {
	startDate: ISODateString;
	endDate: ISODateString;
	totalDays: number;
	ticks: MasterTimelineTickViewModel[];
	rows: MasterTimelineRowViewModel[];
	todayLeftPercent: number | null;
}

export interface CockpitSelectionFactViewModel {
	label: string;
	value: string;
}

export interface CockpitRelatedEntityViewModel {
	key: string;
	label: string;
	status: EntityStatus;
	kindLabel: string;
}

export interface CockpitRelatedGroupViewModel {
	id: string;
	label: string;
	items: CockpitRelatedEntityViewModel[];
}

export interface CockpitSelectionDetailViewModel {
	key: string;
	kind: CockpitEntityKind;
	kindLabel: string;
	title: string;
	status: EntityStatus;
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>;
	facts: CockpitSelectionFactViewModel[];
	peggingBreakdown?: CockpitSelectionPeggingViewModel[];
	remnantQuantity?: number;
	explanationLines: string[];
	relatedGroups: CockpitRelatedGroupViewModel[];
}

export interface CockpitUsabilityViewModel {
	timeline: MasterTimelineViewModel | null;
	selectedKey: string | null;
	highlightedKeys: string[];
	selectedDetail: CockpitSelectionDetailViewModel | null;
}

interface CockpitEntityNode {
	key: string;
	kind: CockpitEntityKind;
	label: string;
	status: EntityStatus;
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>;
	facts: CockpitSelectionFactViewModel[];
	peggingBreakdown?: CockpitSelectionPeggingViewModel[];
	remnantQuantity?: number;
	explanationLines: string[];
	relatedKeys: Set<string>;
}

interface RawTimelineItem {
	key: string;
	entityKey: string;
	label: string;
	type: 'SO' | 'BO' | 'PO' | 'Warning';
	groupId: string;
	groupLabel: string;
	status: EntityStatus;
	state: GanttEventState;
	startDate: ISODateString;
	endDate: ISODateString;
	shape: MasterTimelineItemShape;
}

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function toUtcDate(value: ISODateString): Date {
	return new Date(`${value}T00:00:00Z`);
}

function compareISODate(left: ISODateString, right: ISODateString): number {
	return left.localeCompare(right);
}

function differenceInDays(startDate: ISODateString, endDate: ISODateString): number {
	return Math.round((toUtcDate(endDate).getTime() - toUtcDate(startDate).getTime()) / DAY_IN_MS);
}

function uniqueReasonCodes(
	reasonCodes: Array<Exclude<DelayReasonCode, 'none'>>
): Array<Exclude<DelayReasonCode, 'none'>> {
	return Array.from(new Set(reasonCodes));
}

function formatShortDate(value: ISODateString): string {
	const date = toUtcDate(value);
	return new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC'
	}).format(date);
}

function kindLabel(kind: CockpitEntityKind): string {
	const labels: Record<CockpitEntityKind, string> = {
		'sales-order': 'Scenario Sales Order',
		'committed-sales-order': 'Committed Sales Order',
		'build-order': 'Build Order',
		'purchase-recommendation': 'Purchase Recommendation',
		'committed-purchase-order': 'Committed Purchase Order',
		'component-shortage': 'Component Shortage',
		'planning-issue': 'Planning Issue'
	};

	return labels[kind];
}

function pushFact(
	facts: CockpitSelectionFactViewModel[],
	label: string,
	value: string | null | undefined
): void {
	if (!value) {
		return;
	}

	facts.push({ label, value });
}

function pushRelatedKey(index: Map<string, CockpitEntityNode>, sourceKey: string, targetKey: string): void {
	if (!targetKey || sourceKey === targetKey) {
		return;
	}

	const source = index.get(sourceKey);
	const target = index.get(targetKey);

	if (!source || !target) {
		return;
	}

	source.relatedKeys.add(targetKey);
	target.relatedKeys.add(sourceKey);
}

/**
 * Returns the selected key plus its immediate direct neighbors only.
 *
 * The previous full-BFS approach traversed the entire connected component,
 * causing a selected BO to highlight POs that are only indirectly reachable
 * (e.g. BO-1 → PO-A → BO-2 → PO-B). Direct-neighbor highlighting correctly
 * surfaces only the POs that directly supply this BO's components and only
 * the SOs that this BO directly fulfills.
 */
function resolveDirectNeighborKeys(
	index: Map<string, CockpitEntityNode>,
	selectedKey: string | null
): string[] {
	if (!selectedKey || !index.has(selectedKey)) {
		return [];
	}

	const result = new Set<string>([selectedKey]);

	for (const relatedKey of index.get(selectedKey)?.relatedKeys ?? []) {
		result.add(relatedKey);
	}

	return Array.from(result);
}

function createTimelineTicks(
	startDate: ISODateString,
	endDate: ISODateString
): MasterTimelineTickViewModel[] {
	const ticks: MasterTimelineTickViewModel[] = [];
	let currentTick = startDate;
	let index = 0;

	while (compareISODate(currentTick, endDate) <= 0) {
		const dateObj = toUtcDate(currentTick);
		const dayOfWeek = dateObj.getUTCDay();
		const isWeekStart = dayOfWeek === 1; // Monday
		const isMonthStart = dateObj.getUTCDate() === 1;

		ticks.push({
			key: `tick:${currentTick}`,
			label: index === 0 ? `${formatShortDate(currentTick)} · start` : `${formatShortDate(currentTick)}`,
			leftPercent: percentageFromDate(currentTick, startDate, endDate),
			isWeekStart,
			isMonthStart
		});

		currentTick = addDays(currentTick, 1);
		index++;
	}

	return ticks;
}

function percentageFromDate(
	value: ISODateString,
	rangeStart: ISODateString,
	rangeEnd: ISODateString
): number {
	const totalDays = Math.max(1, differenceInDays(rangeStart, rangeEnd) + 1);
	const offsetDays = Math.min(
		totalDays - 1,
		Math.max(0, differenceInDays(rangeStart, value))
	);
	return (offsetDays / totalDays) * 100;
}

function clipDate(
	value: ISODateString,
	rangeStart: ISODateString,
	rangeEnd: ISODateString
): ISODateString {
	if (compareISODate(value, rangeStart) < 0) {
		return rangeStart;
	}

	if (compareISODate(value, rangeEnd) > 0) {
		return rangeEnd;
	}

	return value;
}

function deriveIssueDate(
	issueKey: string,
	dashboard: PlanningDashboardViewModel
): ISODateString | null {
	const issue = dashboard.issues.find((item) => item.key === issueKey);

	if (!issue) {
		return null;
	}

	const relatedShortage = dashboard.componentShortages.find((item) =>
		issue.relatedShortageKeys.includes(item.key)
	);

	if (relatedShortage) {
		return relatedShortage.requiredDate;
	}

	const relatedPO = dashboard.purchaseRecommendations.find((item) =>
		issue.relatedPurchaseRecommendationIds.includes(item.id)
	);

	if (relatedPO) {
		return relatedPO.requiredReceiptDate;
	}

	const relatedBO = dashboard.buildOrders.find((item) => issue.relatedBuildOrderIds.includes(item.id));

	if (relatedBO) {
		return (
			relatedBO.materialReadyDate ??
			relatedBO.plannedStart ??
			relatedBO.capacityStart ??
			relatedBO.plannedFinish ??
			relatedBO.capacityFinish
		);
	}

	const relatedCommittedBO = dashboard.committedBuildOrders.find((item) => issue.relatedBuildOrderIds.includes(item.id));

	if (relatedCommittedBO) {
		return relatedCommittedBO.startDate ?? relatedCommittedBO.endDate;
	}

	const relatedSO = dashboard.salesOrderImpacts.find((item) =>
		issue.relatedSalesOrderIds.includes(item.id)
	);

	if (relatedSO) {
		return relatedSO.originalDueDate;
	}

	return null;
}

function committedPOStatus(status: PurchaseOrderStatus): EntityStatus {
	if (status === 'placed' || status === 'confirmed') {
		return 'on-time';
	}
	return 'warning';
}

function buildTimelineModel(input: {
	planningView: MaterialPlanningCockpitView;
	dashboard: PlanningDashboardViewModel;
	today: ISODateString;
}): MasterTimelineViewModel | null {
	const { dashboard, planningView, today } = input;

	if (!dashboard.scenario) {
		return null;
	}

	const rawItems: RawTimelineItem[] = [];

	// Process all SOs
	for (const so of planningView.committedSalesOrders) {
		const isCompleted = so.status === 'fulfilled' || so.status === 'cancelled';
		const targetDate = isCompleted 
			? (so.shipmentDate ?? so.completeDate ?? so.targetDate ?? so.lines[0]?.dueDate)
			: (so.targetDate ?? so.lines[0]?.dueDate);

		if (!targetDate) continue;
		
		const state: GanttEventState = isCompleted ? 'committed-completed' : 'committed-open';

		rawItems.push({
			key: `timeline:cso:${so.id}`,
			entityKey: `committed-sales-order:${so.id}`,
			label: so.orderNumber,
			type: 'SO',
			groupId: `so:${so.id}`,
			groupLabel: so.orderNumber,
			status: 'on-time', // Simplified for past items
			state,
			startDate: targetDate,
			endDate: targetDate,
			shape: 'milestone'
		});
	}

	for (const salesOrder of dashboard.salesOrderImpacts) {
		const isDelayed =
			salesOrder.feasibleDueDate != null &&
			salesOrder.feasibleDueDate !== salesOrder.originalDueDate;

		// Original promise milestone (treated as committed reference point)
		rawItems.push({
			key: `timeline:so:${salesOrder.key}:promise`,
			entityKey: salesOrder.key,
			label: isDelayed ? 'Promise' : 'On Time',
			type: 'SO',
			groupId: `so:${salesOrder.id}`,
			groupLabel: salesOrder.orderLabel,
			status: isDelayed ? 'on-time' : salesOrder.status,
			state: 'committed-open',
			startDate: salesOrder.originalDueDate,
			endDate: salesOrder.originalDueDate,
			shape: 'milestone'
		});

		// Delayed feasible-date milestone (only when date slips)
		if (isDelayed && salesOrder.feasibleDueDate) {
			rawItems.push({
				key: `timeline:so:${salesOrder.key}:delayed`,
				entityKey: salesOrder.key,
				label: '← Delayed',
				type: 'SO',
				groupId: `so:${salesOrder.id}`,
				groupLabel: salesOrder.orderLabel,
				status: salesOrder.status,
				state: 'hypothetical',
				startDate: salesOrder.feasibleDueDate,
				endDate: salesOrder.feasibleDueDate,
				shape: 'milestone'
			});
		}
	}

	// Process all BOs
	for (const bo of planningView.committedBuildOrders) {
		const isCompleted = bo.status === 'complete' || bo.status === 'cancelled';
		const endDate = isCompleted 
			? (bo.completedAt ?? bo.plannedFinishDate)
			: bo.plannedFinishDate;
		const startDate = bo.plannedStartDate ?? endDate;

		if (!startDate || !endDate) continue;

		const state: GanttEventState = isCompleted ? 'committed-completed' : 'committed-open';

		rawItems.push({
			key: `timeline:cbo:${bo.id}`,
			entityKey: `committed-build-order:${bo.id}`,
			label: bo.orderNumber,
			type: 'BO',
			groupId: `bo:${bo.id}`,
			groupLabel: bo.orderNumber,
			status: 'on-time',
			state,
			startDate,
			endDate,
			shape: startDate === endDate ? 'milestone' : 'bar'
		});
	}

	for (const buildOrder of dashboard.buildOrders) {
		const startDate = buildOrder.plannedStart ?? buildOrder.capacityStart ?? buildOrder.materialReadyDate;
		const endDate = buildOrder.plannedFinish ?? buildOrder.capacityFinish ?? startDate;

		if (!startDate || !endDate) continue;

		rawItems.push({
			key: `timeline:bo:${buildOrder.key}`,
			entityKey: buildOrder.key,
			label: buildOrder.orderLabel,
			type: 'BO',
			groupId: `bo:${buildOrder.id}`,
			groupLabel: buildOrder.orderLabel,
			status: buildOrder.status,
			state: 'hypothetical',
			startDate,
			endDate,
			shape: startDate === endDate ? 'milestone' : 'bar'
		});
	}

	// Process all POs
	for (const po of planningView.committedPurchaseOrders) {
		for (const line of po.lines) {
			const isCompleted = po.status === 'received' || po.status === 'cancelled';
			const targetDate = isCompleted
				? (po.completeDate ?? line.requiredReceiptDate)
				: line.requiredReceiptDate;

			if (!targetDate) continue;

			const state: GanttEventState = isCompleted ? 'committed-completed' : 'committed-open';

			rawItems.push({
				key: `timeline:cpo:${line.id}`,
				entityKey: `committed-purchase-order:${line.id}`,
				label: po.orderNumber,
				type: 'PO',
				groupId: `po:${po.id}`,
				groupLabel: po.orderNumber,
				status: committedPOStatus(po.status),
				state,
				startDate: targetDate,
				endDate: targetDate,
				shape: 'milestone'
			});
		}
	}

	for (const purchaseRecommendation of dashboard.purchaseRecommendations) {
		const startDate =
			purchaseRecommendation.orderReleaseDate ?? purchaseRecommendation.requiredReceiptDate;
		const endDate =
			purchaseRecommendation.projectedReceiptDate ?? purchaseRecommendation.requiredReceiptDate;

		rawItems.push({
			key: `timeline:po:${purchaseRecommendation.key}`,
			entityKey: purchaseRecommendation.key,
			label: purchaseRecommendation.id,
			type: 'PO',
			groupId: `po:${purchaseRecommendation.id}`,
			groupLabel: purchaseRecommendation.id,
			status: purchaseRecommendation.status,
			state: 'hypothetical',
			startDate,
			endDate,
			shape: startDate === endDate ? 'milestone' : 'bar'
		});
	}

	for (const shortage of dashboard.componentShortages) {
		rawItems.push({
			key: `timeline:shortage:${shortage.key}`,
			entityKey: shortage.key,
			label: shortage.partLabel,
			type: 'Warning',
			groupId: `warning:${shortage.key}`,
			groupLabel: `Shortage: ${shortage.partLabel}`,
			status: shortage.status === 'covered' ? 'warning' : shortage.status,
			state: 'hypothetical',
			startDate: shortage.requiredDate,
			endDate: shortage.requiredDate,
			shape: 'milestone'
		});
	}

	for (const issue of dashboard.issues) {
		const issueDate = deriveIssueDate(issue.key, dashboard);

		if (!issueDate) continue;

		rawItems.push({
			key: `timeline:issue:${issue.key}`,
			entityKey: issue.key,
			label: issue.label,
			type: 'Warning',
			groupId: `warning:${issue.key}`,
			groupLabel: `Issue: ${issue.label}`,
			status: issue.status,
			state: 'hypothetical',
			startDate: issueDate,
			endDate: issueDate,
			shape: 'milestone'
		});
	}

	const allDates = rawItems.flatMap((item) => [item.startDate, item.endDate]);

	if (allDates.length === 0) {
		return null;
	}

	const horizonStart = dashboard.scenario.horizon.startDate;
	const horizonEnd = dashboard.scenario.horizon.endDate;

	const earliestDate = minISODate(...allDates) ?? horizonStart;
	const startDate = compareISODate(today, earliestDate) < 0 ? today : earliestDate;
	const endDate = horizonEnd;

	const totalDays = differenceInDays(startDate, endDate) + 1;
	const ticks = createTimelineTicks(startDate, endDate);

	// Group by row
	const rowsMap = new Map<string, MasterTimelineRowViewModel>();

	for (const item of rawItems) {
		if (!rowsMap.has(item.groupId)) {
			rowsMap.set(item.groupId, {
				id: item.groupId,
				label: item.groupLabel,
				type: item.type,
				events: []
			});
		}

		const row = rowsMap.get(item.groupId)!;
		const clippedStart = clipDate(item.startDate, startDate, endDate);
		const clippedEnd = clipDate(item.endDate, startDate, endDate);
		const leftPercent = percentageFromDate(clippedStart, startDate, endDate);
		const rightPercent = percentageFromDate(clippedEnd, startDate, endDate);
		const dayPercent = 100 / Math.max(1, totalDays);
		const durationWidth = item.shape === 'milestone' ? 0 : Math.max(dayPercent, rightPercent - leftPercent + dayPercent);

		row.events.push({
			key: item.key,
			entityKey: item.entityKey,
			label: item.label,
			status: item.status,
			state: item.state,
			startDate: item.startDate,
			endDate: item.endDate,
			shape: item.shape,
			leftPercent,
			widthPercent: durationWidth
		});
	}

	const rows = Array.from(rowsMap.values()).sort((a, b) => {
		const typeOrder = { 'SO': 1, 'BO': 2, 'PO': 3, 'Warning': 4 };
		if (typeOrder[a.type] !== typeOrder[b.type]) {
			return typeOrder[a.type] - typeOrder[b.type];
		}
		return a.label.localeCompare(b.label);
	});

	const todayLeftPercent =
		compareISODate(today, startDate) >= 0 && compareISODate(today, endDate) <= 0
			? percentageFromDate(today, startDate, endDate)
			: null;

	return {
		startDate,
		endDate,
		totalDays,
		ticks,
		rows,
		todayLeftPercent
	};
}

function buildEntityIndex(dashboard: PlanningDashboardViewModel): Map<string, CockpitEntityNode> {
	const index = new Map<string, CockpitEntityNode>();

	for (const committedSO of dashboard.committedSalesOrders) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Status', committedSO.status);
		pushFact(facts, 'Due Date', committedSO.targetDate ?? 'Not set');

		index.set(committedSO.key, {
			key: committedSO.key,
			kind: 'committed-sales-order',
			label: committedSO.orderLabel,
			status: committedSO.displayStatus,
			reasonCodes: [],
			facts,
			explanationLines: [
				`${committedSO.orderLabel} is an open committed sales order from InvenTree.`,
				committedSO.targetDate
					? `Committed due date: ${committedSO.targetDate}.`
					: 'No due date is set on this sales order.',
				'See the scenario projection below for planning-engine feasibility.'
			],
			relatedKeys: new Set()
		});
	}

	for (const salesOrder of dashboard.salesOrderImpacts) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Requested', salesOrder.originalDueDate);
		pushFact(facts, 'Feasible', salesOrder.feasibleDueDate ?? 'Unfulfilled');
		pushFact(
			facts,
			'Blocking Parts',
			salesOrder.blockingPartLabels.length > 0 ? salesOrder.blockingPartLabels.join(', ') : 'None'
		);
		pushFact(
			facts,
			'Related BOs',
			salesOrder.relatedBuildOrderIds.length > 0
				? salesOrder.relatedBuildOrderIds.join(', ')
				: 'None'
		);

		index.set(salesOrder.key, {
			key: salesOrder.key,
			kind: 'sales-order',
			label: salesOrder.orderLabel,
			status: salesOrder.status,
			reasonCodes: uniqueReasonCodes(salesOrder.reasonCodes),
			facts,
			explanationLines: [
				salesOrder.status === 'on-time'
					? `${salesOrder.orderLabel} is still feasible on its requested date.`
					: `${salesOrder.orderLabel} moves from ${salesOrder.originalDueDate} to ${salesOrder.feasibleDueDate ?? 'unfulfilled'}.`,
				salesOrder.relatedBuildOrderIds.length > 0
					? `The order depends on ${salesOrder.relatedBuildOrderIds.length} build order(s).`
					: 'No build-order dependency was linked for this sales order.',
				salesOrder.blockingPartLabels.length > 0
					? `Blocking materials: ${salesOrder.blockingPartLabels.join(', ')}.`
					: 'No specific blocking component was recorded.'
			],
			relatedKeys: new Set()
		});
	}

	for (const committedBuildOrder of dashboard.committedBuildOrders) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Quantity', `${committedBuildOrder.quantity}`);
		pushFact(facts, 'Status', committedBuildOrder.status);
		if (committedBuildOrder.startDate) pushFact(facts, 'Start Date', committedBuildOrder.startDate);
		if (committedBuildOrder.endDate) pushFact(facts, 'End Date', committedBuildOrder.endDate);

		const explanationLines: string[] = [];
		if (committedBuildOrder.timingStatus === 'overdue') {
			explanationLines.push('This build order is overdue but still counted as committed supply.');
		} else if (committedBuildOrder.timingStatus === 'in-progress') {
			explanationLines.push('This build order is currently in-progress.');
		} else {
			explanationLines.push('This is an upcoming committed build order.');
		}

		index.set(committedBuildOrder.key, {
			key: committedBuildOrder.key,
			kind: 'build-order',
			label: committedBuildOrder.orderLabel,
			status: committedBuildOrder.timingStatus as any,
			reasonCodes: [],
			facts,
			explanationLines,
			relatedKeys: new Set()
		});
	}

	for (const buildOrder of dashboard.buildOrders) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Capacity Slot', `${buildOrder.capacityStart ?? 'n/a'} -> ${buildOrder.capacityFinish ?? 'n/a'}`);
		pushFact(facts, 'Material Ready', buildOrder.materialReadyDate ?? 'Blocked');
		pushFact(facts, 'Planned Window', `${buildOrder.plannedStart ?? 'n/a'} -> ${buildOrder.plannedFinish ?? 'n/a'}`);
		pushFact(
			facts,
			'Blocking Parts',
			buildOrder.blockingPartLabels.length > 0 ? buildOrder.blockingPartLabels.join(', ') : 'None'
		);

		index.set(buildOrder.key, {
			key: buildOrder.key,
			kind: 'build-order',
			label: buildOrder.orderLabel,
			status: buildOrder.status,
			reasonCodes: uniqueReasonCodes(buildOrder.reasonCodes),
			facts,
			explanationLines: [
				buildOrder.materialReadyDate &&
				buildOrder.capacityStart &&
				compareISODate(buildOrder.materialReadyDate, buildOrder.capacityStart) > 0
					? `${buildOrder.orderLabel} cannot start until material is ready on ${buildOrder.materialReadyDate}.`
					: `${buildOrder.orderLabel} remains aligned with its capacity slot.`,
				buildOrder.relatedPurchaseRecommendationIds.length > 0
					? `The build depends on ${buildOrder.relatedPurchaseRecommendationIds.length} purchase recommendation(s).`
					: 'No purchase recommendation was linked to this build.',
				buildOrder.relatedSalesOrderIds.length > 0
					? `This build affects ${buildOrder.relatedSalesOrderIds.length} sales order(s).`
					: 'No downstream sales order was linked to this build.'
			],
			relatedKeys: new Set()
		});
	}

	for (const purchaseRecommendation of dashboard.purchaseRecommendations) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Part', purchaseRecommendation.partLabel);
		pushFact(facts, 'Supplier', purchaseRecommendation.supplierLabel);
		pushFact(
			facts,
			'Receipt Plan',
			`${purchaseRecommendation.projectedReceiptDate ?? purchaseRecommendation.requiredReceiptDate} (required ${purchaseRecommendation.requiredReceiptDate})`
		);
		pushFact(facts, 'Order Release', purchaseRecommendation.orderReleaseDate ?? 'Unknown');
		pushFact(
			facts,
			'Quantity',
			`${purchaseRecommendation.shortageQuantity} shortage -> ${purchaseRecommendation.quantity} ordered`
		);

		index.set(purchaseRecommendation.key, {
			key: purchaseRecommendation.key,
			kind: 'purchase-recommendation',
			label: purchaseRecommendation.id,
			status: purchaseRecommendation.status,
			reasonCodes: uniqueReasonCodes(purchaseRecommendation.reasonCodes),
			facts,
			explanationLines: [
				purchaseRecommendation.projectedReceiptDate &&
				compareISODate(
					purchaseRecommendation.projectedReceiptDate,
					purchaseRecommendation.requiredReceiptDate
				) > 0
					? `${purchaseRecommendation.id} lands after the required receipt date.`
					: `${purchaseRecommendation.id} covers its shortage on or before the required receipt date.`,
				purchaseRecommendation.leadTimeDays === null
					? 'Supplier lead time is missing, so this recommendation needs manual review.'
					: `Supplier lead time in force: ${purchaseRecommendation.leadTimeDays} day(s).`,
				purchaseRecommendation.quantityRuleLabels.length > 0
					? `Quantity rules applied: ${purchaseRecommendation.quantityRuleLabels.join(', ')}.`
					: 'No quantity rules changed the recommendation quantity.'
			],
			relatedKeys: new Set()
		});
	}

	for (const shortage of dashboard.componentShortages) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Required Date', shortage.requiredDate);
		pushFact(facts, 'Opening Stock', String(shortage.openingStock));
		pushFact(facts, 'Inbound Supply', String(shortage.incomingCommittedSupply));
		pushFact(facts, 'Gross Demand', String(shortage.grossDemand));
		pushFact(facts, 'Shortage', String(shortage.shortage));

		index.set(shortage.key, {
			key: shortage.key,
			kind: 'component-shortage',
			label: shortage.partLabel,
			status: shortage.status,
			reasonCodes: uniqueReasonCodes(shortage.reasonCodes),
			facts,
			explanationLines: [
				shortage.shortage > 0
					? `${shortage.partLabel} is short by ${shortage.shortage} unit(s) in ${shortage.bucketKey}.`
					: `${shortage.partLabel} is covered, but late supply still creates risk in ${shortage.bucketKey}.`,
				shortage.relatedBuildOrderIds.length > 0
					? `This shortage blocks ${shortage.relatedBuildOrderIds.length} build order(s).`
					: 'No build order was linked to this shortage.',
				shortage.relatedPurchaseRecommendationIds.length > 0
					? `It maps to ${shortage.relatedPurchaseRecommendationIds.length} purchase recommendation(s).`
					: 'No purchase recommendation currently covers this shortage.'
			],
			relatedKeys: new Set()
		});
	}

	for (const issue of dashboard.issues) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Summary', issue.summary);
		pushFact(facts, 'Part', issue.partLabel ?? null);
		pushFact(
			facts,
			'Linked BOs',
			issue.relatedBuildOrderIds.length > 0 ? issue.relatedBuildOrderIds.join(', ') : 'None'
		);
		pushFact(
			facts,
			'Linked SOs',
			issue.relatedSalesOrderIds.length > 0 ? issue.relatedSalesOrderIds.join(', ') : 'None'
		);

		index.set(issue.key, {
			key: issue.key,
			kind: 'planning-issue',
			label: issue.label,
			status: issue.status,
			reasonCodes: uniqueReasonCodes(issue.reasonCodes),
			facts,
			explanationLines: [
				issue.summary,
				issue.partLabel ? `Affected part: ${issue.partLabel}.` : 'The issue is not scoped to one part.',
				issue.relatedPurchaseRecommendationIds.length > 0
					? `It touches ${issue.relatedPurchaseRecommendationIds.length} purchase recommendation(s).`
					: 'No purchase recommendation link was recorded.'
			],
			relatedKeys: new Set()
		});
	}

	for (const committedPO of dashboard.committedPurchaseOrders) {
		const facts: CockpitSelectionFactViewModel[] = [];
		pushFact(facts, 'Part', committedPO.partLabel);
		pushFact(facts, 'Supplier', committedPO.supplierLabel);
		pushFact(facts, 'Outstanding Qty', String(committedPO.outstandingQuantity));
		pushFact(facts, 'Required Receipt', committedPO.requiredReceiptDate ?? 'No date');
		pushFact(facts, 'Status', committedPO.status);

		index.set(committedPO.key, {
			key: committedPO.key,
			kind: 'committed-purchase-order',
			label: `${committedPO.orderLabel} · ${committedPO.partLabel}`,
			status: committedPOStatus(committedPO.status),
			reasonCodes: [],
			facts,
			explanationLines: [
				`${committedPO.orderLabel} is a committed inbound PO for ${committedPO.outstandingQuantity} unit(s) of ${committedPO.partLabel}.`,
				committedPO.requiredReceiptDate
					? `Expected receipt date: ${committedPO.requiredReceiptDate}.`
					: 'No receipt date set — schedule may be unreliable.',
				committedPO.relatedShortageKeys.length > 0
					? `This PO covers demand linked to ${committedPO.relatedShortageKeys.length} shortage bucket(s).`
					: 'No shortage bucket directly linked to this PO.'
			],
			relatedKeys: new Set()
		});
	}

	for (const salesOrder of dashboard.salesOrderImpacts) {
		for (const buildOrderId of salesOrder.relatedBuildOrderIds) {
			pushRelatedKey(index, salesOrder.key, `build-order:${buildOrderId}`);
		}

		for (const purchaseRecommendationId of salesOrder.relatedPurchaseRecommendationIds) {
			pushRelatedKey(
				index,
				salesOrder.key,
				`purchase-recommendation:${purchaseRecommendationId}`
			);
		}
	}

	for (const committedSO of dashboard.committedSalesOrders) {
		pushRelatedKey(index, committedSO.key, `sales-order:${committedSO.id}`);
	}

	for (const committedBuildOrder of dashboard.committedBuildOrders) {
		for (const salesOrderId of committedBuildOrder.relatedSalesOrderIds) {
			pushRelatedKey(index, committedBuildOrder.key, `sales-order:${salesOrderId}`);
		}

		for (const purchaseRecommendationId of committedBuildOrder.relatedPurchaseRecommendationIds) {
			pushRelatedKey(
				index,
				committedBuildOrder.key,
				`purchase-recommendation:${purchaseRecommendationId}`
			);
		}

		for (const shortageKey of committedBuildOrder.relatedShortageKeys) {
			pushRelatedKey(index, committedBuildOrder.key, shortageKey);
		}
	}

	for (const buildOrder of dashboard.buildOrders) {
		for (const salesOrderId of buildOrder.relatedSalesOrderIds) {
			pushRelatedKey(index, buildOrder.key, `sales-order:${salesOrderId}`);
		}

		for (const purchaseRecommendationId of buildOrder.relatedPurchaseRecommendationIds) {
			pushRelatedKey(
				index,
				buildOrder.key,
				`purchase-recommendation:${purchaseRecommendationId}`
			);
		}

		for (const shortageKey of buildOrder.relatedShortageKeys) {
			pushRelatedKey(index, buildOrder.key, shortageKey);
		}
	}

	for (const purchaseRecommendation of dashboard.purchaseRecommendations) {
		for (const buildOrderId of purchaseRecommendation.relatedBuildOrderIds) {
			pushRelatedKey(index, purchaseRecommendation.key, `build-order:${buildOrderId}`);
		}

		for (const salesOrderId of purchaseRecommendation.relatedSalesOrderIds) {
			pushRelatedKey(index, purchaseRecommendation.key, `sales-order:${salesOrderId}`);
		}

		for (const shortageKey of purchaseRecommendation.relatedShortageKeys) {
			pushRelatedKey(index, purchaseRecommendation.key, shortageKey);
		}
	}

	for (const committedPO of dashboard.committedPurchaseOrders) {
		for (const shortageKey of committedPO.relatedShortageKeys) {
			pushRelatedKey(index, committedPO.key, shortageKey);
		}

		for (const buildOrderId of committedPO.relatedBuildOrderIds) {
			pushRelatedKey(index, committedPO.key, `build-order:${buildOrderId}`);
		}
	}

	for (const shortage of dashboard.componentShortages) {
		for (const buildOrderId of shortage.relatedBuildOrderIds) {
			pushRelatedKey(index, shortage.key, `build-order:${buildOrderId}`);
		}

		for (const salesOrderId of shortage.relatedSalesOrderIds) {
			pushRelatedKey(index, shortage.key, `sales-order:${salesOrderId}`);
		}

		for (const purchaseRecommendationId of shortage.relatedPurchaseRecommendationIds) {
			pushRelatedKey(index, shortage.key, `purchase-recommendation:${purchaseRecommendationId}`);
		}
	}

	for (const issue of dashboard.issues) {
		for (const buildOrderId of issue.relatedBuildOrderIds) {
			pushRelatedKey(index, issue.key, `build-order:${buildOrderId}`);
		}

		for (const salesOrderId of issue.relatedSalesOrderIds) {
			pushRelatedKey(index, issue.key, `sales-order:${salesOrderId}`);
		}

		for (const purchaseRecommendationId of issue.relatedPurchaseRecommendationIds) {
			pushRelatedKey(index, issue.key, `purchase-recommendation:${purchaseRecommendationId}`);
		}

		for (const shortageKey of issue.relatedShortageKeys) {
			pushRelatedKey(index, issue.key, shortageKey);
		}
	}

	return index;
}

function buildRelatedGroups(
	index: Map<string, CockpitEntityNode>,
	node: CockpitEntityNode
): CockpitRelatedGroupViewModel[] {
	const order: CockpitEntityKind[] = [
		'committed-sales-order',
		'sales-order',
		'build-order',
		'purchase-recommendation',
		'committed-purchase-order',
		'component-shortage',
		'planning-issue'
	];
	const grouped = new Map<CockpitEntityKind, CockpitRelatedEntityViewModel[]>();

	for (const relatedKey of node.relatedKeys) {
		const relatedNode = index.get(relatedKey);

		if (!relatedNode) {
			continue;
		}

		const group = grouped.get(relatedNode.kind) ?? [];
		group.push({
			key: relatedNode.key,
			label: relatedNode.label,
			status: relatedNode.status,
			kindLabel: kindLabel(relatedNode.kind)
		});
		grouped.set(relatedNode.kind, group);
	}

	return order
		.map((kind) => ({
			id: kind,
			label: `${kindLabel(kind)}s`,
			items: (grouped.get(kind) ?? []).sort((left, right) => left.label.localeCompare(right.label))
		}))
		.filter((group) => group.items.length > 0);
}

function deriveSelectionDetail(
	index: Map<string, CockpitEntityNode>,
	selectedKey: string | null
): CockpitSelectionDetailViewModel | null {
	if (!selectedKey) {
		return null;
	}

	const node = index.get(selectedKey);

	if (!node) {
		return null;
	}

	return {
		key: node.key,
		kind: node.kind,
		kindLabel: kindLabel(node.kind),
		title: node.label,
		status: node.status,
		reasonCodes: node.reasonCodes,
		facts: node.facts,
		peggingBreakdown: node.peggingBreakdown,
		remnantQuantity: node.remnantQuantity,
		explanationLines: node.explanationLines.length > 0
			? node.explanationLines
			: node.reasonCodes.map((reasonCode) => formatDelayReasonLabel(reasonCode)),
		relatedGroups: buildRelatedGroups(index, node)
	};
}

export function buildCockpitUsabilityViewModel(input: {
	planningView: MaterialPlanningCockpitView;
	dashboard: PlanningDashboardViewModel;
	selectedKey: string | null;
	today: ISODateString;
}): CockpitUsabilityViewModel {
	const entityIndex = buildEntityIndex(input.dashboard);
	const highlightedKeys = resolveDirectNeighborKeys(entityIndex, input.selectedKey);

	return {
		timeline: buildTimelineModel({
			planningView: input.planningView,
			dashboard: input.dashboard,
			today: input.today
		}),
		selectedKey: input.selectedKey,
		highlightedKeys,
		selectedDetail: deriveSelectionDetail(entityIndex, input.selectedKey)
	};
}
