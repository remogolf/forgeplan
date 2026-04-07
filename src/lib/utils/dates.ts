import type { ISODateString, DayBucketKey } from '$lib/types/common';

export function compareISODate(left: ISODateString, right: ISODateString): number {
	return left.localeCompare(right);
}

export function addDays(date: ISODateString, days: number): ISODateString {
	const utcDate = new Date(`${date}T00:00:00Z`);
	utcDate.setUTCDate(utcDate.getUTCDate() + days);

	return toISODateString(utcDate);
}

export function differenceInDays(startDate: ISODateString, endDate: ISODateString): number {
	const start = new Date(`${startDate}T00:00:00Z`);
	const end = new Date(`${endDate}T00:00:00Z`);

	return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

export function toISODateString(date: Date): ISODateString {
	return date.toISOString().slice(0, 10) as ISODateString;
}

export function isISODateString(value: string): value is ISODateString {
	return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function toDayBucketKey(date: ISODateString): DayBucketKey {
	return date;
}

export function maxISODate(...dates: Array<ISODateString | null | undefined>): ISODateString | null {
	const validDates = dates.filter((date): date is ISODateString => Boolean(date));

	if (!validDates.length) {
		return null;
	}

	return validDates.sort(compareISODate)[validDates.length - 1];
}

export function minISODate(...dates: Array<ISODateString | null | undefined>): ISODateString | null {
	const validDates = dates.filter((date): date is ISODateString => Boolean(date));

	if (!validDates.length) {
		return null;
	}

	return validDates.sort(compareISODate)[0];
}
