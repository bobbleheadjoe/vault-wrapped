import { moment as obsidianMoment } from "obsidian";

/**
 * The parts of Moment.js this plugin uses, typed here so the code doesn't depend on Moment's own
 * type package being installed. Obsidian ships Moment itself; only its types live elsewhere.
 */
export interface Moment {
	add(amount: number, unit: string): Moment;
	clone(): Moment;
	day(): number;
	day(value: number): Moment;
	daysInMonth(): number;
	diff(other: Moment, unit?: string): number;
	format(format?: string): string;
	isLeapYear(): boolean;
	isValid(): boolean;
	month(): number;
	month(value: number): Moment;
	valueOf(): number;
	year(): number;
}

/** A parsing format: a format string, or Moment's own marker for ISO 8601. */
export type MomentFormat = string | { readonly __momentFormat: unique symbol };

export interface MomentFactory {
	(input?: string | number | Date | { year: number; month: number; day: number }, format?: MomentFormat | MomentFormat[], strict?: boolean): Moment;
	ISO_8601: MomentFormat;
}

export const moment = obsidianMoment as unknown as MomentFactory;
