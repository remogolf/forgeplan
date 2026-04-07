import type { EntityId } from '$lib/types/common';

export function indexById<T extends { id: EntityId }>(items: T[]): Record<EntityId, T> {
	return Object.fromEntries(items.map((item) => [item.id, item]));
}

export function uniqueValues<T>(values: T[]): T[] {
	return Array.from(new Set(values));
}
