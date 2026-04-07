import type { EntityId, ISODateString, SourceTrace } from '$lib/types/common';
import type { InvenTreeCustomStateRecord } from '$lib/types/inventree';

export interface NormalizationIssue {
	scope:
		| 'sales-orders'
		| 'build-orders'
		| 'purchase-orders'
		| 'stock'
		| 'parts'
		| 'bom'
		| 'supplier-parts'
		| 'lead-times';
	severity: 'warning' | 'error';
	message: string;
	recordType: string;
	recordId: number;
}

export interface NormalizationResult<TItem> {
	items: TItem[];
	issues: NormalizationIssue[];
}

export function buildEntityId(recordType: string, inventreeId: number): EntityId {
	return `inventree:${recordType}:${inventreeId}`;
}

export function buildSourceTrace(
	recordType: string,
	recordId: number,
	path: string | undefined
): SourceTrace {
	return {
		system: 'inventree',
		recordType,
		recordId,
		path
	};
}

export function toOptionalISODate(value: string | null | undefined): ISODateString | null {
	if (!value) {
		return null;
	}

	return value.slice(0, 10) as ISODateString;
}

export function buildIssue(
	scope: NormalizationIssue['scope'],
	recordType: string,
	recordId: number,
	message: string,
	severity: NormalizationIssue['severity'] = 'warning'
): NormalizationIssue {
	return {
		scope,
		severity,
		message,
		recordType,
		recordId
	};
}

export function groupByKey<TItem, TKey extends string | number>(
	items: TItem[],
	getKey: (item: TItem) => TKey
): Map<TKey, TItem[]> {
	const grouped = new Map<TKey, TItem[]>();

	for (const item of items) {
		const key = getKey(item);
		const current = grouped.get(key);

		if (current) {
			current.push(item);
			continue;
		}

		grouped.set(key, [item]);
	}

	return grouped;
}

export function normalizeFreeTextStatus(label: string | null | undefined): string {
	return (label ?? '').trim().toLowerCase();
}

export function buildStatusLookup(
	statuses: InvenTreeCustomStateRecord[]
): Map<number, InvenTreeCustomStateRecord> {
	return new Map(statuses.map((status) => [status.key, status]));
}

export function pickPositiveNumber(value: number | null | undefined): number | null {
	return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
