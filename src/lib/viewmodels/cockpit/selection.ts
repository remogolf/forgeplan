import type { SelectionState } from '$lib/stores/selection.store';
import type {
	BORecommendationRowViewModel,
	CockpitIssueRowViewModel,
	ComponentShortageRowViewModel,
	PORecommendationRowViewModel,
	SOImpactRowViewModel
} from './presentation';

export interface SelectionHighlightViewModel {
	selectedKey: string | null;
	highlightedKeys: Set<string>;
}

export function buildSelectionHighlightViewModel(
	selection: SelectionState,
	data: {
		salesOrders: SOImpactRowViewModel[];
		buildOrders: BORecommendationRowViewModel[];
		purchaseRecommendations: PORecommendationRowViewModel[];
		shortages: ComponentShortageRowViewModel[];
		issues: CockpitIssueRowViewModel[];
	}
): SelectionHighlightViewModel {
	const { selectedKey, type, id } = selection;
	const highlightedKeys = new Set<string>();

	if (!selectedKey || !type || !id) {
		return { selectedKey: null, highlightedKeys };
	}

	highlightedKeys.add(selectedKey);

	switch (type) {
		case 'so': {
			// Find SO
			const so = data.salesOrders.find((s) => s.id === id);
			if (so) {
				so.relatedBuildOrderIds.forEach((boId) => highlightedKeys.add(`build-order:${boId}`));
				so.relatedPurchaseRecommendationIds.forEach((poId) =>
					highlightedKeys.add(`purchase-recommendation:${poId}`)
				);
				// Highlighting related shortages indirectly via BOs
				data.buildOrders
					.filter((bo) => so.relatedBuildOrderIds.includes(bo.id))
					.forEach((bo) => {
						bo.relatedShortageKeys.forEach((key) => highlightedKeys.add(key));
					});
			}
			break;
		}
		case 'bo': {
			const bo = data.buildOrders.find((b) => b.id === id);
			if (bo) {
				bo.relatedSalesOrderIds.forEach((soId) => highlightedKeys.add(`sales-order:${soId}`));
				bo.relatedPurchaseRecommendationIds.forEach((poId) =>
					highlightedKeys.add(`purchase-recommendation:${poId}`)
				);
				bo.relatedShortageKeys.forEach((key) => highlightedKeys.add(key));
			}
			break;
		}
		case 'po': {
			const po = data.purchaseRecommendations.find((p) => p.id === id);
			if (po) {
				po.relatedBuildOrderIds.forEach((boId) => highlightedKeys.add(`build-order:${boId}`));
				po.relatedSalesOrderIds.forEach((soId) => highlightedKeys.add(`sales-order:${soId}`));
				po.relatedShortageKeys.forEach((key) => highlightedKeys.add(key));
			}
			break;
		}
		case 'shortage': {
			const shortage = data.shortages.find((s) => s.key === selectedKey);
			if (shortage) {
				shortage.relatedBuildOrderIds.forEach((boId) => highlightedKeys.add(`build-order:${boId}`));
				shortage.relatedSalesOrderIds.forEach((soId) => highlightedKeys.add(`sales-order:${soId}`));
				shortage.relatedPurchaseRecommendationIds.forEach((poId) =>
					highlightedKeys.add(`purchase-recommendation:${poId}`)
				);
			}
			break;
		}
		case 'issue': {
			const issue = data.issues.find((i) => i.id === id);
			if (issue) {
				issue.relatedBuildOrderIds.forEach((boId) => highlightedKeys.add(`build-order:${boId}`));
				issue.relatedSalesOrderIds.forEach((soId) => highlightedKeys.add(`sales-order:${soId}`));
				issue.relatedPurchaseRecommendationIds.forEach((poId) =>
					highlightedKeys.add(`purchase-recommendation:${poId}`)
				);
				issue.relatedShortageKeys.forEach((key) => highlightedKeys.add(key));
			}
			break;
		}
	}

	return { selectedKey, highlightedKeys };
}
