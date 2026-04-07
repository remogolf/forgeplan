import type { Part } from '$lib/domain/inventory/part';
import type { ComponentPlan } from '$lib/domain/planning/component-plan';
import type { EntityId, ISODateString, SupplyCoverageStatus } from '$lib/types/common';

export interface ComponentStockBucketViewModel {
	bucketKey: string;
	startDate: ISODateString;
	endDate: ISODateString;
	isPast: boolean;
	isCurrent: boolean;
	grossDemand: number;
	openingStock: number;
	incomingCommittedSupply: number;
	plannedInbound: number;
	committedClosingStock: number;
	fullClosingStock: number;
	shortage: number;
	netAvailabilityStatus: SupplyCoverageStatus;
}

export interface ComponentStockChartViewModel {
	componentPartId: EntityId;
	partLabel: string;
	parentFGLabel: string;
	maxQuantity: number;
	buckets: ComponentStockBucketViewModel[];
}

export function buildComponentStockChartViewModel(
	plan: ComponentPlan,
	partById: Map<EntityId, Part>,
	today: ISODateString
): ComponentStockChartViewModel {
	const compPart = partById.get(plan.componentPartId);
	const partLabel = compPart ? `${compPart.sku} ${compPart.name}` : plan.componentPartId;

	const parentPartId = plan.lines[0]?.parentPartId ?? null;
	const parentPart = parentPartId ? partById.get(parentPartId) : null;
	const parentFGLabel = parentPart ? `${parentPart.sku} ${parentPart.name}` : (parentPartId ?? '');

	let maxQuantity = 0;

	const buckets: ComponentStockBucketViewModel[] = plan.lines.map((line) => {
		const isPast = line.endDate < today;
		const isCurrent = line.startDate <= today && line.endDate >= today;

		const committedClosingStock = Math.max(
			line.openingStock + line.incomingCommittedSupply - line.grossDemand,
			0
		);
		const fullClosingStock = Math.max(
			line.openingStock + line.incomingCommittedSupply + line.requiredPurchaseQuantity - line.grossDemand,
			0
		);

		const supplyStack =
			line.openingStock + line.incomingCommittedSupply + line.requiredPurchaseQuantity;
		maxQuantity = Math.max(maxQuantity, supplyStack, line.grossDemand);

		return {
			bucketKey: line.bucketKey,
			startDate: line.startDate,
			endDate: line.endDate,
			isPast,
			isCurrent,
			grossDemand: line.grossDemand,
			openingStock: line.openingStock,
			incomingCommittedSupply: line.incomingCommittedSupply,
			plannedInbound: line.requiredPurchaseQuantity,
			committedClosingStock,
			fullClosingStock,
			shortage: line.shortage,
			netAvailabilityStatus: line.netAvailabilityStatus
		};
	});

	return {
		componentPartId: plan.componentPartId,
		partLabel,
		parentFGLabel,
		maxQuantity,
		buckets
	};
}
