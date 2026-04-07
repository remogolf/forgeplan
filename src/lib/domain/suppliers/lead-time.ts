import type { EntityId, SourceTrace } from '$lib/types/common';

export type LeadTimeSourceType =
	| 'supplier-part-parameter'
	| 'supplier-part-note'
	| 'unknown';

export interface LeadTimeInfo {
	id: EntityId;
	partId: EntityId;
	supplierPartId: EntityId;
	supplierId: EntityId;
	leadTimeDays: number | null;
	rawValue?: string | null;
	units?: string | null;
	templateId?: EntityId | null;
	templateName?: string | null;
	sourceType: LeadTimeSourceType;
	isValid: boolean;
	isAmbiguous: boolean;
	ambiguityReason?: string | null;
	sourceTrace: SourceTrace;
}
