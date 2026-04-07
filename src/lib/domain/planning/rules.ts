import type { Quantity } from '$lib/types/common';

export type QuantityRuleApplicationCode =
	| 'minimum-order-quantity'
	| 'order-multiple'
	| 'lot-size';

export interface QuantityRuleApplication {
	code: QuantityRuleApplicationCode;
	configuredValue: Quantity;
	inputQuantity: Quantity;
	outputQuantity: Quantity;
}
