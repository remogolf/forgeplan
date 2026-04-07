import type { QuantityRule } from '$lib/types/common';
import type { QuantityRuleApplication } from '$lib/domain/planning/rules';

export function applyQuantityRule(
	quantity: number,
	quantityRule?: QuantityRule
): {
	adjustedQuantity: number;
	applications: QuantityRuleApplication[];
} {
	// Quantity rules only apply to a real net need.
	// Zero (or negative) shortage requires no purchase/build regardless of MOQ.
	if (quantity <= 0) {
		return { adjustedQuantity: 0, applications: [] };
	}

	let adjustedQuantity = quantity;
	const applications: QuantityRuleApplication[] = [];

	if (quantityRule?.minimumOrderQuantity && adjustedQuantity < quantityRule.minimumOrderQuantity) {
		applications.push({
			code: 'minimum-order-quantity',
			configuredValue: quantityRule.minimumOrderQuantity,
			inputQuantity: adjustedQuantity,
			outputQuantity: quantityRule.minimumOrderQuantity
		});
		adjustedQuantity = quantityRule.minimumOrderQuantity;
	}

	if (quantityRule?.lotSize && quantityRule.lotSize > 0) {
		const roundedQuantity = Math.ceil(adjustedQuantity / quantityRule.lotSize) * quantityRule.lotSize;

		if (roundedQuantity !== adjustedQuantity) {
			applications.push({
				code: 'lot-size',
				configuredValue: quantityRule.lotSize,
				inputQuantity: adjustedQuantity,
				outputQuantity: roundedQuantity
			});
		}

		adjustedQuantity = roundedQuantity;
	}

	if (quantityRule?.orderMultiple && quantityRule.orderMultiple > 0) {
		const roundedQuantity =
			Math.ceil(adjustedQuantity / quantityRule.orderMultiple) * quantityRule.orderMultiple;

		if (roundedQuantity !== adjustedQuantity) {
			applications.push({
				code: 'order-multiple',
				configuredValue: quantityRule.orderMultiple,
				inputQuantity: adjustedQuantity,
				outputQuantity: roundedQuantity
			});
		}

		adjustedQuantity =
			roundedQuantity;
	}

	return {
		adjustedQuantity,
		applications
	};
}
