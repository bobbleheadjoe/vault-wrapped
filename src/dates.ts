import { App, TFile } from "obsidian";
import { moment } from "./moment";

export type { Moment } from "./moment";
import type { Moment } from "./moment";

/**
 * Where a note's creation date came from, most to least trustworthy.
 * "file" is the file system's own dates, which sync and copying can reset.
 */
export type DateSource = "property" | "daily" | "filename" | "file";

export interface DailyConfig {
	folder: string;
	format: string;
}

/**
 * The parts of Obsidian this reads that aren't in its public types: other plugins' settings and the app's own setup.
 * Everything is optional, because none of it is promised to be there.
 */
export interface AppInternals {
	plugins?: {
		enabledPlugins?: Set<string>;
		getPlugin?(id: string): {
			settings?: {
				daily?: { enabled?: boolean; folder?: string; format?: string };
				templates_folder?: unknown;
			};
		} | null | undefined;
	};
	internalPlugins?: {
		plugins?: Record<string, { enabled?: boolean }>;
		getPluginById?(id: string): {
			enabled?: boolean;
			instance?: { options?: { folder?: string; format?: string } };
		} | null | undefined;
	};
	vault?: { getConfig?(key: string): unknown };
	customCss?: { enabledSnippets?: Set<string> };
}

const MIN_YEAR = 1990;
const MIN_FILE_MS = Date.UTC(MIN_YEAR, 0, 1);

/**
 * A usable file time in milliseconds, or 0 when there isn't one.
 * Some sync and copy tools write the time in seconds where milliseconds belong, which dates the file to
 * January 1970. Read as seconds those are real dates, so they're converted. Anything else that early is dropped.
 */
export function fileTime(t: number): number {
	if (t >= MIN_FILE_MS) return t;
	const fromSeconds = t * 1000;
	return fromSeconds >= MIN_FILE_MS && fromSeconds <= Date.now() + 86_400_000 ? fromSeconds : 0;
}

const PROPERTY_FORMATS = [
	moment.ISO_8601,
	"YYYY-MM-DD HH:mm:ss",
	"YYYY-MM-DD HH:mm",
	"YYYY-MM-DD h:mm a",
	"YYYY-MM-DD",
	"YYYY/MM/DD",
	"MMMM D, YYYY",
	"MMM D, YYYY",
	"MMMM D, YYYY h:mm A",
	"D MMMM YYYY",
	"YYYYMMDDHHmmss",
	"YYYYMMDDHHmm",
	"YYYYMMDD",
];

/** YYYY-MM-DD in local time, without going through moment (much faster across tens of thousands of notes). */
export function dayKeyOf(ms: number): string {
	const d = new Date(ms);
	const m = d.getMonth() + 1;
	const day = d.getDate();
	return `${d.getFullYear()}-${m < 10 ? "0" : ""}${m}-${day < 10 ? "0" : ""}${day}`;
}

/** Lets the browser paint and handle input between batches of work. */
export function yieldToUI(): Promise<void> {
	return new Promise((r) => window.setTimeout(r, 0));
}

const HAS_YEAR_RE = /\d{4}/;
const ISO_START_RE = /^\d{4}-\d{2}-\d{2}/;

function normFolder(folder: string): string {
	return folder.trim().replace(/^\/+|\/+$/g, "");
}

function plausible(m: Moment): boolean {
	return m.isValid() && m.year() >= MIN_YEAR && m.year() <= moment().year() + 1;
}

/** Reads the daily note folder and format from Periodic Notes or the core Daily notes plugin. */
export function getDailyConfig(app: App): DailyConfig | null {
	const anyApp = app as App & AppInternals;
	const periodic = anyApp.plugins?.getPlugin?.("periodic-notes");
	const pd = periodic?.settings?.daily;
	if (periodic && pd && pd.enabled !== false) {
		return { folder: normFolder(pd.folder ?? ""), format: pd.format || "YYYY-MM-DD" };
	}
	const core = anyApp.internalPlugins?.getPluginById?.("daily-notes");
	if (core?.enabled) {
		const o = core.instance?.options ?? {};
		return { folder: normFolder(o.folder ?? ""), format: o.format || "YYYY-MM-DD" };
	}
	return null;
}

/** Template folders from the core Templates plugin and Templater, which shouldn't count as notes. */
export function getTemplateFolders(app: App): string[] {
	const anyApp = app as App & AppInternals;
	const out: string[] = [];
	const core = anyApp.internalPlugins?.getPluginById?.("templates");
	if (core?.enabled && core.instance?.options?.folder) out.push(normFolder(core.instance.options.folder));
	const templater = anyApp.plugins?.getPlugin?.("templater-obsidian");
	const tf = templater?.settings?.templates_folder;
	if (typeof tf === "string" && tf.trim()) out.push(normFolder(tf));
	return out.filter((f) => f.length > 0);
}

export function parsePropertyDate(value: unknown): Moment | null {
	if (value === null || value === undefined) return null;
	if (Array.isArray(value)) return value.length ? parsePropertyDate(value[0]) : null;
	if (typeof value === "number") {
		if (value > 1e11) {
			const m = moment(value);
			return plausible(m) ? m : null;
		}
		value = String(value);
	}
	if (typeof value !== "string") return null;
	const s = value.replace(/^\[\[|\]\]$/g, "").replace(/^["']|["']$/g, "").trim();
	if (!s || !/\d/.test(s)) return null;
	if (ISO_START_RE.test(s)) {
		const iso = moment(s, moment.ISO_8601, true);
		if (plausible(iso)) return iso;
	}
	const m = moment(s, PROPERTY_FORMATS, true);
	return plausible(m) ? m : null;
}

const DAILY_FALLBACK_RE = /^\d{4}-\d{2}-\d{2}$/;
const LEADING_DASHED_RE = /^(\d{4}-\d{2}-\d{2})(?!\d)/;
const LEADING_ID_RE = /^(\d{14}|\d{12}|\d{8})(?!\d)/;

export class DateResolver {
	private props: string[];

	constructor(
		private app: App,
		propertyNames: string[],
		private daily: DailyConfig | null,
	) {
		this.props = propertyNames.map((p) => p.toLowerCase());
	}

	/** Returns the date a daily note is for, or null if the file isn't a daily note. */
	dailyDate(file: TFile): Moment | null {
		// Every daily note name carries a year, so skip the (slow) date parsing for names without one.
		if (!HAS_YEAR_RE.test(file.path)) return null;
		const d = this.daily;
		if (d) {
			const prefix = d.folder ? d.folder + "/" : "";
			if (!prefix || file.path.startsWith(prefix)) {
				const rel = file.path.slice(prefix.length).replace(/\.md$/, "");
				let m = moment(rel, d.format, true);
				if (plausible(m)) return m;
				if (!d.format.includes("/")) {
					m = moment(file.basename, d.format, true);
					if (plausible(m)) return m;
				}
			}
		}
		if (DAILY_FALLBACK_RE.test(file.basename)) {
			const m = moment(file.basename, "YYYY-MM-DD", true);
			if (plausible(m)) return m;
		}
		return null;
	}

	private propertyDate(file: TFile): Moment | null {
		const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
		if (!fm) return null;
		for (const key of Object.keys(fm)) {
			if (this.props.includes(key.toLowerCase())) {
				const m = parsePropertyDate(fm[key]);
				if (m) return m;
			}
		}
		return null;
	}

	private filenameDate(file: TFile): Moment | null {
		if (!HAS_YEAR_RE.test(file.basename)) return null;
		const dashed = LEADING_DASHED_RE.exec(file.basename);
		if (dashed) {
			const m = moment(dashed[1], "YYYY-MM-DD", true);
			if (plausible(m)) return m;
		}
		const id = LEADING_ID_RE.exec(file.basename);
		if (id) {
			const fmt = id[1].length === 14 ? "YYYYMMDDHHmmss" : id[1].length === 12 ? "YYYYMMDDHHmm" : "YYYYMMDD";
			const m = moment(id[1], fmt, true);
			if (plausible(m)) return m;
		}
		return null;
	}

	/**
	 * The file system's creation date, or null if the file has no usable date.
	 * A file can't be created after it was last modified, so take the earlier one.
	 */
	static fileDate(file: TFile): Moment | null {
		const c = fileTime(file.stat.ctime);
		const m = fileTime(file.stat.mtime);
		const t = c > 0 && m > 0 ? Math.min(c, m) : Math.max(c, m);
		return t > 0 ? moment(t) : null;
	}

	/** Null when nothing says when the note was created: no property, no dated name and no usable file date. */
	resolve(file: TFile): { created: Moment; source: DateSource; daily: boolean } | null {
		const daily = this.dailyDate(file);
		const prop = this.propertyDate(file);
		if (prop) return { created: prop, source: "property", daily: !!daily };
		if (daily) return { created: daily, source: "daily", daily: true };
		const name = this.filenameDate(file);
		if (name) return { created: name, source: "filename", daily: false };
		const fileDate = DateResolver.fileDate(file);
		return fileDate ? { created: fileDate, source: "file", daily: false } : null;
	}
}
