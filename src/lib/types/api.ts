export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
export type ApiQueryValue = string | number | boolean | null | undefined;
export type ApiQueryParams = Record<string, ApiQueryValue | ApiQueryValue[]>;

export interface ApiError {
	status: number;
	code: string;
	message: string;
	details?: unknown;
}

export interface PaginatedApiResponse<TItem> {
	count: number;
	next: string | null;
	previous: string | null;
	results: TItem[];
}

export interface InvenTreeConnectionConfig {
	baseUrl: string;
	apiToken?: string;
	timeoutMs?: number;
}
