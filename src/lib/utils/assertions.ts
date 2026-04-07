export function assertNonNullable<T>(
	value: T,
	message: string
): asserts value is NonNullable<T> {
	if (value === null || value === undefined) {
		throw new Error(message);
	}
}

export function assertNever(value: never, message = 'Unhandled case'): never {
	throw new Error(`${message}: ${String(value)}`);
}
