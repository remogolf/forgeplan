import type {
	ApiQueryParams,
	HttpMethod,
	InvenTreeConnectionConfig,
	PaginatedApiResponse
} from '$lib/types/api';

export interface InvenTreeRequestOptions {
	method: HttpMethod;
	path: string;
	query?: ApiQueryParams;
	body?: unknown;
	headers?: Record<string, string>;
	signal?: AbortSignal;
}

export interface InvenTreeClient {
	config: InvenTreeConnectionConfig;
	request<TResponse>(options: InvenTreeRequestOptions): Promise<TResponse>;
	requestAllPages<TItem>(options: Omit<InvenTreeRequestOptions, 'method'>): Promise<TItem[]>;
}

export class InvenTreeClientError extends Error {
	status?: number;
	details?: unknown;

	constructor(message: string, options: { status?: number; details?: unknown } = {}) {
		super(message);
		this.name = 'InvenTreeClientError';
		this.status = options.status;
		this.details = options.details;
	}
}

function isPaginatedResponse<TItem>(value: unknown): value is PaginatedApiResponse<TItem> {
	return Boolean(
		value &&
			typeof value === 'object' &&
			'results' in value &&
			Array.isArray((value as PaginatedApiResponse<TItem>).results)
	);
}

function buildUrl(baseUrl: string, path: string, query?: ApiQueryParams): string {
	const url = path.startsWith('http://') || path.startsWith('https://')
		? new URL(path)
		: new URL(path, `${baseUrl}/`);

	if (query) {
		for (const [key, rawValue] of Object.entries(query)) {
			const values = Array.isArray(rawValue) ? rawValue : [rawValue];

			for (const value of values) {
				if (value === undefined || value === null) {
					continue;
				}

				url.searchParams.append(key, String(value));
			}
		}
	}

	return url.toString();
}

function createTimeoutSignal(timeoutMs: number, signal?: AbortSignal): AbortSignal {
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

	if (signal) {
		signal.addEventListener('abort', () => controller.abort(), { once: true });
	}

	controller.signal.addEventListener('abort', () => clearTimeout(timeoutId), { once: true });

	return controller.signal;
}

async function parseResponse(response: Response): Promise<unknown> {
	const contentType = response.headers.get('content-type') ?? '';

	if (contentType.includes('application/json')) {
		return response.json();
	}

	return response.text();
}

export function createInvenTreeClient(config: InvenTreeConnectionConfig): InvenTreeClient {
	async function request<TResponse>(options: InvenTreeRequestOptions): Promise<TResponse> {
		const url = buildUrl(config.baseUrl, options.path, options.query);
		const headers: Record<string, string> = {
			Accept: 'application/json',
			...options.headers
		};

		if (config.apiToken) {
			headers.Authorization = `Token ${config.apiToken}`;
		}

		if (options.body !== undefined) {
			headers['Content-Type'] = 'application/json';
		}

		let response: Response;

		try {
			response = await fetch(url, {
				method: options.method,
				headers,
				body: options.body === undefined ? undefined : JSON.stringify(options.body),
				signal: createTimeoutSignal(config.timeoutMs ?? 15_000, options.signal)
			});
		} catch (error) {
			throw new InvenTreeClientError('Failed to reach InvenTree API.', {
				details: error
			});
		}

		const payload = await parseResponse(response);

		if (!response.ok) {
			throw new InvenTreeClientError(`InvenTree request failed with status ${response.status}.`, {
				status: response.status,
				details: payload
			});
		}

		return payload as TResponse;
	}

	async function requestAllPages<TItem>(
		options: Omit<InvenTreeRequestOptions, 'method'>
	): Promise<TItem[]> {
		const results: TItem[] = [];
		let nextPath: string | null = options.path;
		let query = options.query;

		while (nextPath) {
			const page: PaginatedApiResponse<TItem> | TItem[] = await request<
				PaginatedApiResponse<TItem> | TItem[]
			>({
				method: 'GET',
				path: nextPath,
				query
			});

			if (Array.isArray(page)) {
				results.push(...page);
				break;
			}

			if (!isPaginatedResponse<TItem>(page)) {
				throw new InvenTreeClientError('InvenTree list response was not paginated as expected.', {
					details: page
				});
			}

			results.push(...page.results);
			nextPath = page.next;
			query = undefined;
		}

		return results;
	}

	return {
		config,
		request,
		requestAllPages
	};
}
