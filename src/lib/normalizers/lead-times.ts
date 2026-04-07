import type { LeadTimeInfo } from '$lib/domain/suppliers/lead-time';
import type {
	InvenTreeParameterRecord,
	InvenTreeSupplierPartRecord
} from '$lib/types/inventree';
import {
	buildEntityId,
	buildIssue,
	buildSourceTrace,
	groupByKey,
	normalizeFreeTextStatus,
	type NormalizationIssue,
	type NormalizationResult
} from '$lib/normalizers/common';

const DAY_KEYWORDS = ['day', 'days', 'd'];
const WEEK_KEYWORDS = ['week', 'weeks', 'wk', 'w'];
const LEAD_TIME_KEYWORDS = ['lead time', 'lead-time', 'leadtime'];

function includesLeadTimeKeyword(value: string | null | undefined): boolean {
	const normalized = normalizeFreeTextStatus(value);
	return LEAD_TIME_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

function parseLeadTimeDays(rawValue: string | null | undefined, units: string | null | undefined): number | null {
	const normalizedUnits = normalizeFreeTextStatus(units);
	const numeric = rawValue ? Number.parseFloat(rawValue) : Number.NaN;

	if (!Number.isFinite(numeric)) {
		return null;
	}

	if (WEEK_KEYWORDS.includes(normalizedUnits)) {
		return numeric * 7;
	}

	if (!normalizedUnits || DAY_KEYWORDS.includes(normalizedUnits)) {
		return numeric;
	}

	return null;
}

function extractNoteLeadTimeDays(note: string | null | undefined): number | null {
	if (!note) {
		return null;
	}

	const match = note.match(/(\d+(?:\.\d+)?)\s*(day|days|week|weeks)/i);

	if (!match) {
		return null;
	}

	const quantity = Number.parseFloat(match[1]);
	const unit = match[2].toLowerCase();

	return unit.startsWith('week') ? quantity * 7 : quantity;
}

export function extractSupplierLeadTimes(
	supplierPartRecords: InvenTreeSupplierPartRecord[],
	parameters: InvenTreeParameterRecord[]
): NormalizationResult<LeadTimeInfo> {
	const issues: NormalizationIssue[] = [];
	const parametersByModelId = groupByKey(
		parameters.filter((parameter) => parameter.model_type === 'company.supplierpart'),
		(parameter) => parameter.model_id
	);

	const items: LeadTimeInfo[] = supplierPartRecords.map((supplierPart) => {
		const matchingParameters = (parametersByModelId.get(supplierPart.pk) ?? []).filter(
			(parameter) =>
				includesLeadTimeKeyword(parameter.template_detail.name) ||
				includesLeadTimeKeyword(parameter.template_detail.description)
		);
		const hasAmbiguousParameterSet = matchingParameters.length > 1;

		if (hasAmbiguousParameterSet) {
			issues.push(
				buildIssue(
					'lead-times',
					'supplier-part',
					supplierPart.pk,
					'Multiple supplier-part parameters look like lead time inputs; no numeric lead time will be promoted until the ambiguity is resolved.'
				)
			);
		}

		const parameter = hasAmbiguousParameterSet ? null : (matchingParameters[0] ?? null);
		const parameterDays = parameter
			? parseLeadTimeDays(
					parameter.data_numeric !== null && parameter.data_numeric !== undefined
						? String(parameter.data_numeric)
						: parameter.data,
					parameter.template_detail.units
				)
			: null;
		const noteDays = extractNoteLeadTimeDays(supplierPart.note ?? supplierPart.notes ?? null);
		const leadTimeDays = hasAmbiguousParameterSet ? null : (parameterDays ?? noteDays);
		const sourceType = parameter ? 'supplier-part-parameter' : noteDays !== null ? 'supplier-part-note' : 'unknown';

		if (!parameter && noteDays === null && !hasAmbiguousParameterSet) {
			issues.push(
				buildIssue(
					'lead-times',
					'supplier-part',
					supplierPart.pk,
					'No lead-time parameter or parseable note found for supplier part.'
				)
			);
		}

		return {
			id: buildEntityId('lead-time', supplierPart.pk),
			partId: buildEntityId('part', supplierPart.part),
			supplierPartId: buildEntityId('supplier-part', supplierPart.pk),
			supplierId: buildEntityId('company', supplierPart.supplier),
			leadTimeDays,
			rawValue: parameter?.data ?? supplierPart.note ?? supplierPart.notes ?? null,
			units: parameter?.template_detail.units ?? null,
			templateId: parameter ? buildEntityId('parameter-template', parameter.template) : null,
			templateName: parameter?.template_detail.name ?? null,
			sourceType,
			isValid: leadTimeDays !== null && !hasAmbiguousParameterSet,
			isAmbiguous: hasAmbiguousParameterSet,
			ambiguityReason:
				hasAmbiguousParameterSet
					? 'Multiple lead-time-looking parameters were found on the same supplier part.'
					: null,
			sourceTrace: buildSourceTrace(
				sourceType === 'supplier-part-parameter' ? 'parameter' : 'supplier-part',
				sourceType === 'supplier-part-parameter' && parameter ? parameter.pk : supplierPart.pk,
				sourceType === 'supplier-part-parameter' ? '/api/parameter/' : '/api/company/part/'
			)
		} satisfies LeadTimeInfo;
	});

	return {
		items,
		issues
	};
}
