import type { ApiQueryParams } from '$lib/types/api';

export type InvenTreeParameterModelType =
	| 'part.part'
	| 'company.manufacturerpart'
	| 'build.build'
	| 'company.company'
	| 'company.supplierpart'
	| 'order.purchaseorder'
	| 'order.salesorder'
	| 'order.returnorder'
	| 'stock.stocklocation';

export interface InvenTreeCompanyBrief {
	pk: number;
	name: string;
}

export interface InvenTreePartBrief {
	pk: number;
	name: string;
	IPN?: string | null;
	revision?: string | null;
	default_location?: number | null;
}

export interface InvenTreeLocationBrief {
	pk: number;
	name: string;
	pathstring?: string | null;
}

export interface InvenTreeSalesOrderRecord {
	pk: number;
	reference: string;
	customer?: number | null;
	customer_reference?: string | null;
	creation_date?: string | null;
	issue_date?: string | null;
	start_date?: string | null;
	target_date?: string | null;
	shipment_date?: string | null;
	status: number;
	status_text: string;
	status_custom_key?: number | null;
	overdue?: boolean | null;
	project_code?: number | null;
	customer_detail?: InvenTreeCompanyBrief | null;
}

export interface InvenTreeSalesOrderLineRecord {
	pk: number;
	order: number;
	part?: number | null;
	quantity: number;
	reference?: string | null;
	target_date?: string | null;
	allocated: number;
	shipped: number;
	overdue?: boolean | null;
	part_detail?: InvenTreePartBrief | null;
	order_detail?: InvenTreeSalesOrderRecord | null;
}

export interface InvenTreeBuildRecord {
	pk: number;
	reference: string;
	part: number;
	quantity: number;
	completed: number;
	creation_date?: string | null;
	start_date?: string | null;
	target_date?: string | null;
	completion_date?: string | null;
	status: number;
	status_text: string;
	status_custom_key?: number | null;
	sales_order?: number | null;
	external: boolean;
	overdue?: boolean | null;
	part_detail?: InvenTreePartBrief | null;
}

export interface InvenTreePurchaseOrderRecord {
	pk: number;
	reference: string;
	supplier: number | null;
	supplier_name: string;
	supplier_reference?: string | null;
	creation_date?: string | null;
	issue_date?: string | null;
	start_date?: string | null;
	target_date?: string | null;
	complete_date?: string | null;
	status: number;
	status_text: string;
	status_custom_key?: number | null;
	overdue?: boolean | null;
	destination?: number | null;
}

export interface InvenTreePurchaseOrderLineRecord {
	pk: number;
	order: number;
	part?: number | null;
	internal_part?: number | null;
	internal_part_name?: string | null;
	quantity: number;
	received: number;
	reference?: string | null;
	target_date?: string | null;
	build_order?: number | null;
	destination?: number | null;
	overdue?: boolean | null;
	order_detail?: InvenTreePurchaseOrderRecord | null;
}

export interface InvenTreeStockItemRecord {
	pk: number;
	part: number;
	location?: number | null;
	quantity: number;
	allocated?: number | null;
	serial?: string | null;
	batch?: string | null;
	build?: number | null;
	consumed_by?: number | null;
	purchase_order?: number | null;
	sales_order?: number | null;
	status?: number | null;
	status_text?: string | null;
	supplier_part?: number | null;
	in_stock: boolean;
	updated?: string | null;
	stocktake_date?: string | null;
	part_detail?: InvenTreePartBrief | null;
	location_detail?: InvenTreeLocationBrief | null;
	supplier_part_detail?: InvenTreeSupplierPartRecord | null;
}

export interface InvenTreeBomItemRecord {
	pk: number;
	part: number;
	sub_part: number;
	quantity: number;
	reference?: string | null;
	attrition?: number | null;
	setup_quantity?: number | null;
	rounding_multiple?: number | null;
	allow_variants?: boolean;
	inherited?: boolean;
	optional?: boolean;
	consumable?: boolean;
	validated?: boolean;
	part_detail?: InvenTreePartBrief | null;
	sub_part_detail?: InvenTreePartBrief | null;
	substitutes?: number[] | null;
}

export interface InvenTreePartRecord {
	pk: number;
	IPN?: string | null;
	name: string;
	description?: string | null;
	revision?: string | null;
	active: boolean;
	assembly?: boolean;
	component?: boolean;
	purchaseable?: boolean;
	salable?: boolean;
	trackable?: boolean;
	virtual?: boolean;
	units?: string | null;
	default_location?: number | null;
	default_supplier?: number | null;
	minimum_stock?: number | null;
	creation_date?: string | null;
	in_stock?: number | null;
	ordering?: number | null;
	unallocated_stock?: number | null;
}

export interface InvenTreeSupplierPartRecord {
	pk: number;
	part: number;
	supplier: number;
	SKU: string;
	MPN?: string | null;
	description?: string | null;
	active: boolean;
	packaging?: string | null;
	pack_quantity?: string | null;
	pack_quantity_native?: number | null;
	link?: string | null;
	note?: string | null;
	notes?: string | null;
	in_stock?: number | null;
	on_order?: number | null;
	updated?: string | null;
	availability_updated?: string | null;
	manufacturer_part?: number | null;
	supplier_detail?: InvenTreeCompanyBrief | null;
}

export interface InvenTreeParameterTemplateRecord {
	pk: number;
	name: string;
	units?: string | null;
	description?: string | null;
	model_type?: string | null;
	choices?: string | null;
	enabled?: boolean;
}

export interface InvenTreeParameterRecord {
	pk: number;
	template: number;
	model_type: InvenTreeParameterModelType;
	model_id: number;
	data: string;
	data_numeric?: number | null;
	note?: string | null;
	updated?: string | null;
	template_detail: InvenTreeParameterTemplateRecord;
}

export interface InvenTreeCustomStateRecord {
	pk: number;
	key: number;
	name: string;
	label: string;
	logical_key: number;
	model_name: string;
	reference_status: number;
}

export interface InvenTreeStatusValueRecord {
	key: number;
	name: string;
	label: string;
	color?: string;
}

export interface InvenTreeStatusClassResponse {
	status_class: string;
	values: Record<string, InvenTreeStatusValueRecord>;
}

export interface InvenTreeUserMeRecord {
	username: string;
	first_name?: string;
	last_name?: string;
	email?: string;
}

export interface InvenTreeReadOptions {
	path: string;
	query?: ApiQueryParams;
}
