import { describe, expect, it } from 'vitest';
import type { InvenTreeParameterRecord, InvenTreeSupplierPartRecord } from '$lib/types/inventree';
import { extractSupplierLeadTimes } from '$lib/normalizers/lead-times';
import fixtureJson from '../../fixtures/inventree/committed-foundation.json';

interface LeadTimeFixture {
	supplierParts: InvenTreeSupplierPartRecord[];
	parameters: InvenTreeParameterRecord[];
}

describe('extractSupplierLeadTimes', () => {
	it('parses parameter, note, and ambiguous lead-time sources', () => {
		const fixture = fixtureJson as LeadTimeFixture;
		const result = extractSupplierLeadTimes(fixture.supplierParts, fixture.parameters);

		const bySupplierPartId = new Map(result.items.map((item) => [item.supplierPartId, item]));

		expect(bySupplierPartId.get('inventree:supplier-part:900')?.leadTimeDays).toBe(14);
		expect(bySupplierPartId.get('inventree:supplier-part:901')?.leadTimeDays).toBe(21);
		expect(bySupplierPartId.get('inventree:supplier-part:903')?.leadTimeDays).toBeNull();
		expect(bySupplierPartId.get('inventree:supplier-part:903')?.isValid).toBe(false);
		expect(bySupplierPartId.get('inventree:supplier-part:903')?.isAmbiguous).toBe(true);
		expect(result.issues.some((issue) => issue.recordId === 903)).toBe(true);
	});
});
