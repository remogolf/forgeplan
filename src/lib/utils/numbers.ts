import type { Quantity } from '$lib/types/common';

export function coerceQuantity(value: number): Quantity {
	return Number.isFinite(value) ? value : 0;
}

export function coerceNonNegativeQuantity(value: number): Quantity {
	return Math.max(coerceQuantity(value), 0);
}

export function isPositiveQuantity(value: Quantity): boolean {
	return value > 0;
}
