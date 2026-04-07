import type { DemandProjectionEntry } from '$lib/domain/planning/demand';

const DRAFT_KEY_PREFIX = 'forgeplan3:demand-draft:v1:';

function getStorage(): Storage | null {
	if (typeof localStorage === 'undefined') {
		return null;
	}

	return localStorage;
}

function isValidEntry(value: unknown): value is DemandProjectionEntry {
	if (typeof value !== 'object' || value === null) {
		return false;
	}

	const obj = value as Record<string, unknown>;

	return (
		typeof obj.id === 'string' &&
		typeof obj.scenarioId === 'string' &&
		typeof obj.partId === 'string' &&
		typeof obj.bucketKey === 'string' &&
		typeof obj.quantity === 'number'
	);
}

export function saveDemandDraft(scenarioId: string, entries: DemandProjectionEntry[]): void {
	const storage = getStorage();

	if (!storage) {
		return;
	}

	try {
		storage.setItem(DRAFT_KEY_PREFIX + scenarioId, JSON.stringify(entries));
	} catch {
		// Silently ignore quota errors.
	}
}

export function loadDemandDraft(scenarioId: string): DemandProjectionEntry[] | null {
	const storage = getStorage();

	if (!storage) {
		return null;
	}

	const raw = storage.getItem(DRAFT_KEY_PREFIX + scenarioId);

	if (!raw) {
		return null;
	}

	try {
		const parsed = JSON.parse(raw);

		if (!Array.isArray(parsed)) {
			return null;
		}

		const entries = parsed.filter(isValidEntry);

		return entries.length > 0 ? entries : null;
	} catch {
		return null;
	}
}

export function clearDemandDraft(scenarioId: string): void {
	const storage = getStorage();

	if (!storage) {
		return;
	}

	storage.removeItem(DRAFT_KEY_PREFIX + scenarioId);
}
