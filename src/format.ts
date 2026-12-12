import { moment } from "obsidian";
import { bookBeaten, readingTime } from "./fun";

export function fmt(n: number): string {
	return Math.round(n).toLocaleString("en-US");
}

/** Short form for big numbers on the card: 1,234,567 → 1.2M. */
export function fmtShort(n: number): string {
	if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
	if (n >= 100_000) return `${Math.round(n / 1000)}K`;
	return fmt(n);
}

export function plural(n: number, one: string, many: string): string {
	return n === 1 ? one : many;
}

export function niceDate(day: string): string {
	return moment(day, "YYYY-MM-DD").format("MMMM D");
}

export function monthName(i: number): string {
	return moment().month(i).format("MMMM");
}

export function weekdayName(i: number): string {
	return moment().day(i).format("dddd");
}

/** A friendly size comparison for a word count: a well-known book it beats (or book pages), then how long it would take to read back. */
export function wordsComparison(words: number): string {
	const book = bookBeaten(words);
	const pages = Math.max(1, Math.round(words / 275));
	const size = book ? `That's longer than ${book}.` : `That's about ${fmt(pages)} book ${plural(pages, "page", "pages")}.`;
	const time = readingTime(words);
	return time ? `${size} Reading it all back would take ${time}.` : size;
}

export function fmtBytes(bytes: number): string {
	const mb = bytes / (1024 * 1024);
	if (mb >= 1024) return `${(mb / 1024).toFixed(1).replace(/\.0$/, "")} GB`;
	if (mb >= 10) return `${Math.round(mb)} MB`;
	if (mb >= 1) return `${mb.toFixed(1).replace(/\.0$/, "")} MB`;
	return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
