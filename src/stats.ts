import { App, CachedMetadata, TFile, TFolder, getAllTags, moment } from "obsidian";
import { DateResolver, DateSource, Moment, dayKeyOf, getDailyConfig, getTemplateFolders, yieldToUI } from "./dates";
import { countWords } from "./word-count";
import { Personality, pickPersonality } from "./personality";
import { MILESTONES, WordOfYear, wordOfYear } from "./fun";
import { WrappedSettings, parseList } from "./settings";

/** A day where at least this many notes only have file-system dates looks like an import or a sync, not writing. */
export const BULK_DAY_MIN = 50;

/** A new note still being edited this many days after it was created counts as one you kept growing. */
export const GROW_DAYS = 7;

export interface NoteEntry {
	file: TFile;
	created: Moment;
	dayKey: string;
	source: DateSource;
	daily: boolean;
}

export interface OtherEntry {
	file: TFile;
	created: Moment | null;
}

export interface VaultIndex {
	notes: NoteEntry[];
	/** Notes with no usable creation date. They count toward the all-time totals but never toward a year. */
	undated: TFile[];
	others: OtherEntry[];
	/** Days (YYYY-MM-DD) whose file-dated notes look like a bulk import. */
	bulkDays: Map<string, number>;
	/** Days where 50+ older notes were all last modified, like a find-and-replace or a sync. */
	bulkEditDays: Set<string>;
	/** Lowercased property names that only record when a note was created. */
	dateProps: Set<string>;
	isExcluded: (path: string) => boolean;
	totalNotes: number;
	/** Every dated note, oldest first. Worked out the first time a milestone is looked up. */
	ordered?: NoteEntry[];
}

/** The whole vault as it is today, not just this year. */
export interface VaultSnapshot {
	notes: number;
	folders: number;
	files: number;
	canvases: number;
	bases: number;
	tags: number;
	links: number;
	/** Distinct link targets that don't exist yet: notes waiting to be written. */
	unwritten: number;
	communityPlugins: number;
	corePlugins: number;
	theme: string | null;
	snippets: number;
	sizeBytes: number;
	/** Creation date (YYYY-MM-DD) of the oldest counted note. */
	since: string | null;
}

export interface NoteRef {
	path: string;
	title: string;
}

export interface WrappedStats {
	year: number;
	vaultName: string;
	totalNotes: number;
	notesCreated: number;
	wordsWritten: number;
	perMonth: number[];
	perDay: Record<string, number>;
	activeDays: number;
	longestStreak: { days: number; start: string; end: string } | null;
	busiestMonth: { month: number; count: number } | null;
	busiestDay: { date: string; count: number } | null;
	favoriteWeekday: { weekday: number; count: number } | null;
	dailyNotes: number;
	attachments: number;
	canvases: number;
	bases: number;
	firstNote: (NoteRef & { date: string }) | null;
	longestNote: (NoteRef & { words: number }) | null;
	/** The word that shows up in the most titles of this year's notes (daily notes aside). */
	wordOfYear: WordOfYear | null;
	/** The biggest round number the vault passed this year, and the note that got it there. */
	milestone: (NoteRef & { n: number; date: string }) | null;
	// Curate
	curatePool: number;
	refined: number;
	organized: number;
	topTags: { tag: string; count: number }[];
	newTags: number;
	/** The most-used tags that first appeared this year. */
	topNewTags: { tag: string; count: number }[];
	// Connect
	linksMade: number;
	connected: number;
	topLinked: (NoteRef & { count: number }) | null;
	// Cultivate
	olderRevisited: number;
	grownNew: number;
	oldestRevisited: (NoteRef & { year: number }) | null;
	skippedBulk: { date: string; count: number }[];
	skippedBulkEdits: number;
	sources: Record<DateSource, number>;
	vault: VaultSnapshot;
	personality: Personality;
}

const DAY = "YYYY-MM-DD";

function makeExcluder(folders: string[]): (path: string) => boolean {
	const clean = folders.map((f) => f.replace(/^\/+|\/+$/g, "")).filter((f) => f.length > 0);
	return (path) => clean.some((f) => path === f || path.startsWith(f + "/"));
}

/** How many notes to handle before letting Obsidian breathe. */
const BATCH = 1500;

export async function buildIndex(
	app: App,
	settings: WrappedSettings,
	onProgress?: (done: number, total: number) => void,
): Promise<VaultIndex> {
	const excluded = makeExcluder([...parseList(settings.excludedFolders, /\n/), ...getTemplateFolders(app)]);
	const propNames = parseList(settings.createdProperties, /,/);
	const resolver = new DateResolver(app, propNames, getDailyConfig(app));

	const notes: NoteEntry[] = [];
	const undated: TFile[] = [];
	const all = app.vault.getMarkdownFiles();
	for (let i = 0; i < all.length; i++) {
		const file = all[i];
		if (i % BATCH === 0 && i > 0) {
			onProgress?.(i, all.length);
			await yieldToUI();
		}
		if (excluded(file.path)) continue;
		const r = resolver.resolve(file);
		if (!r) {
			undated.push(file);
			continue;
		}
		notes.push({ file, created: r.created, dayKey: dayKeyOf(r.created.valueOf()), source: r.source, daily: r.daily });
	}
	onProgress?.(all.length, all.length);

	const fileDated = new Map<string, number>();
	for (const n of notes) {
		if (n.source === "file") fileDated.set(n.dayKey, (fileDated.get(n.dayKey) ?? 0) + 1);
	}
	const bulkDays = new Map<string, number>();
	for (const [day, count] of fileDated) if (count >= BULK_DAY_MIN) bulkDays.set(day, count);

	// Last-modified days shared by many notes from an earlier day: a plugin, a find-and-replace or a sync touched them.
	const editDays = new Map<string, number>();
	for (const n of notes) {
		if (n.daily) continue;
		const day = dayKeyOf(n.file.stat.mtime);
		if (day > n.dayKey) editDays.set(day, (editDays.get(day) ?? 0) + 1);
	}
	const bulkEditDays = new Set<string>();
	for (const [day, count] of editDays) if (count >= BULK_DAY_MIN) bulkEditDays.add(day);

	const others: OtherEntry[] = [];
	for (const file of app.vault.getFiles()) {
		if (file.extension === "md" || excluded(file.path)) continue;
		others.push({ file, created: DateResolver.fileDate(file) });
	}

	const dateProps = new Set(propNames.map((p) => p.toLowerCase()));
	return { notes, undated, others, bulkDays, bulkEditDays, dateProps, isExcluded: excluded, totalNotes: notes.length + undated.length };
}

/** Years that have at least one counted note, newest first. */
export function availableYears(index: VaultIndex): number[] {
	const years = new Set<number>();
	for (const n of index.notes) {
		if (isBulk(index, n)) continue;
		years.add(n.created.year());
	}
	return [...years].sort((a, b) => b - a);
}

function isBulk(index: VaultIndex, n: NoteEntry): boolean {
	return n.source === "file" && index.bulkDays.has(n.dayKey);
}

function ref(file: TFile): NoteRef {
	return { path: file.path, title: file.basename };
}

/** Every dated note, oldest first. Notes created at the same moment go in path order, so the result never changes between runs. */
function inOrder(index: VaultIndex): NoteEntry[] {
	if (!index.ordered) {
		const keyed = index.notes.map((n) => ({ n, t: n.created.valueOf(), path: n.file.path }));
		keyed.sort((a, b) => a.t - b.t || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
		index.ordered = keyed.map((k) => k.n);
	}
	return index.ordered;
}

/**
 * The biggest round number of notes the vault passed in a year, with the note that got it there.
 * Notes with no date count as the oldest. A note from a bulk import has no real creation date,
 * so it can't be the one that hit the number.
 */
function milestoneFor(index: VaultIndex, year: number): WrappedStats["milestone"] {
	const ordered = inOrder(index);
	const before = index.undated.length;
	for (let i = MILESTONES.length - 1; i >= 0; i--) {
		const n = MILESTONES[i];
		if (n > index.totalNotes || n <= before) continue;
		const entry = ordered[n - before - 1];
		if (entry.created.year() !== year || isBulk(index, entry)) continue;
		return { ...ref(entry.file), n, date: entry.dayKey };
	}
	return null;
}

/** Frontmatter keys that don't count as curating a note. */
const PASSIVE_PROPS = new Set(["position", "aliases", "alias", "cssclasses", "cssclass", "tags", "tag", "date", "updated", "modified", "last modified", "date modified"]);
function lowerTags(cache: CachedMetadata | null): Set<string> {
	const out = new Set<string>();
	if (cache) for (const t of getAllTags(cache) ?? []) out.add(t.toLowerCase());
	return out;
}

/** Saved share cards from this plugin, which shouldn't count as the user's files. Cards saved before the rename were called "Vault Wrapped <year>". */
function isShareCard(file: TFile): boolean {
	return file.extension === "png" && /^(Practical PKM Wrapped|Vault Wrapped) /.test(file.basename);
}

export async function snapshot(app: App, index: VaultIndex): Promise<VaultSnapshot> {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const anyApp = app as any;
	let folders = 0;
	for (const f of app.vault.getAllLoadedFiles()) {
		if (f instanceof TFolder && !f.isRoot() && !index.isExcluded(f.path)) folders++;
	}

	const tags = new Set<string>();
	let links = 0;
	const unwritten = new Set<string>();
	let sizeBytes = 0;
	let since: string | null = null;
	const tally = (file: TFile) => {
		const cache = app.metadataCache.getFileCache(file);
		for (const t of lowerTags(cache)) tags.add(t);
		links += (cache?.links?.length ?? 0) + (cache?.frontmatterLinks?.length ?? 0);
		for (const target of Object.keys(app.metadataCache.unresolvedLinks[file.path] ?? {})) unwritten.add(target.toLowerCase());
		sizeBytes += file.stat.size;
	};
	for (let i = 0; i < index.notes.length; i++) {
		const n = index.notes[i];
		if (i % BATCH === 0 && i > 0) await yieldToUI();
		tally(n.file);
		if (!isBulk(index, n) && (!since || n.dayKey < since)) since = n.dayKey;
	}
	for (const file of index.undated) tally(file);

	let files = 0;
	let canvases = 0;
	let bases = 0;
	for (const o of index.others) {
		if (isShareCard(o.file)) continue;
		sizeBytes += o.file.stat.size;
		if (o.file.extension === "canvas") canvases++;
		else if (o.file.extension === "base") bases++;
		else files++;
	}

	const enabled: Set<string> | undefined = anyApp.plugins?.enabledPlugins;
	const core = anyApp.internalPlugins?.plugins ?? {};
	const corePlugins = Object.values(core).filter((p) => (p as { enabled?: boolean }).enabled).length;
	const theme = anyApp.vault?.getConfig?.("cssTheme");
	const snippets: Set<string> | undefined = anyApp.customCss?.enabledSnippets;

	return {
		notes: index.totalNotes,
		folders,
		files,
		canvases,
		bases,
		tags: tags.size,
		links,
		unwritten: unwritten.size,
		communityPlugins: enabled?.size ?? 0,
		corePlugins,
		theme: typeof theme === "string" && theme.trim() ? theme.trim() : null,
		snippets: snippets?.size ?? 0,
		sizeBytes,
		since,
	};
}

export async function computeStats(
	app: App,
	index: VaultIndex,
	year: number,
	wordCache: Map<string, number>,
	onProgress?: (done: number, total: number) => void,
): Promise<WrappedStats> {
	const yearStart = moment({ year, month: 0, day: 1 }).valueOf();
	const yearEnd = moment({ year: year + 1, month: 0, day: 1 }).valueOf();
	const inYear = index.notes.filter((n) => n.created.year() === year && !isBulk(index, n));
	inYear.sort((a, b) => a.created.valueOf() - b.created.valueOf());

	const words = async (f: TFile): Promise<number> => {
		const key = `${f.path}:${f.stat.mtime}`;
		let w = wordCache.get(key);
		if (w === undefined) {
			w = countWords(await app.vault.cachedRead(f));
			wordCache.set(key, w);
		}
		return w;
	};

	// Notes linked to from anywhere in the vault.
	const linkedTo = new Set<string>();
	for (const [source, targets] of Object.entries(app.metadataCache.resolvedLinks)) {
		for (const t of Object.keys(targets)) if (t !== source) linkedTo.add(t);
	}

	const perMonth = new Array(12).fill(0) as number[];
	const perDay: Record<string, number> = {};
	const weekdays = new Array(7).fill(0) as number[];
	const tagCounts = new Map<string, { tag: string; count: number }>();
	const backlinks = new Map<string, number>();
	const sources: Record<DateSource, number> = { property: 0, daily: 0, filename: 0, file: 0 };
	let dailyNotes = 0;
	let linksMade = 0;
	let connected = 0;
	let curatePool = 0;
	let refined = 0;
	let organized = 0;
	let grownNew = 0;

	for (const n of inYear) {
		perMonth[n.created.month()]++;
		perDay[n.dayKey] = (perDay[n.dayKey] ?? 0) + 1;
		weekdays[n.created.day()]++;
		sources[n.source]++;
		if (n.daily) dailyNotes++;

		const cache = app.metadataCache.getFileCache(n.file);
		const tags = lowerTags(cache);
		const outLinks = (cache?.links?.length ?? 0) + (cache?.frontmatterLinks?.length ?? 0);
		linksMade += outLinks;
		if (outLinks > 0 || (cache?.embeds?.length ?? 0) > 0 || linkedTo.has(n.file.path)) connected++;

		if (cache) {
			const seen = new Set<string>();
			for (const raw of getAllTags(cache) ?? []) {
				const key = raw.toLowerCase();
				if (seen.has(key)) continue;
				seen.add(key);
				const t = tagCounts.get(key) ?? { tag: raw, count: 0 };
				t.count++;
				tagCounts.set(key, t);
			}
		}
		const targets = app.metadataCache.resolvedLinks[n.file.path] ?? {};
		for (const target of Object.keys(targets)) {
			if (target === n.file.path || !target.endsWith(".md")) continue;
			backlinks.set(target, (backlinks.get(target) ?? 0) + 1);
		}

		if (!n.daily) {
			curatePool++;
			const mtime = n.file.stat.mtime;
			const mDay = dayKeyOf(mtime);
			if (mDay > n.dayKey && !index.bulkEditDays.has(mDay)) refined++;
			const activeProps = Object.keys(cache?.frontmatter ?? {}).filter(
				(k) => !PASSIVE_PROPS.has(k.toLowerCase()) && !index.dateProps.has(k.toLowerCase()),
			);
			if (tags.size > 0 || activeProps.length > 0) organized++;
			if (mtime - n.created.valueOf() >= GROW_DAYS * 86_400_000 && !index.bulkEditDays.has(mDay)) grownNew++;
		}
	}

	// Cultivate: older notes you came back to and edited this year.
	const older = index.notes.filter((n) => {
		if (n.daily || isBulk(index, n) || n.created.valueOf() >= yearStart) return false;
		const m = n.file.stat.mtime;
		return m >= yearStart && m < yearEnd && !index.bulkEditDays.has(dayKeyOf(m));
	});
	let oldestRevisited: WrappedStats["oldestRevisited"] = null;
	for (const n of older) {
		if (!oldestRevisited || n.created.year() < oldestRevisited.year) oldestRevisited = { ...ref(n.file), year: n.created.year() };
	}

	// Tags that never appeared in a note created before this year.
	const olderTags = new Set<string>();
	for (let i = 0; i < index.notes.length; i++) {
		const n = index.notes[i];
		if (i % BATCH === 0 && i > 0) await yieldToUI();
		if (n.created.valueOf() >= yearStart) continue;
		for (const t of lowerTags(app.metadataCache.getFileCache(n.file))) olderTags.add(t);
	}
	const newTagList: { tag: string; count: number }[] = [];
	for (const [key, entry] of tagCounts) if (!olderTags.has(key)) newTagList.push(entry);
	const newTags = newTagList.length;
	const topNewTags = newTagList.sort((a, b) => b.count - a.count).slice(0, 5);

	// Words in every new note.
	const toRead = inYear.length;
	let done = 0;
	const tick = async () => {
		done++;
		if (onProgress && done % 40 === 0) {
			onProgress(done, toRead);
			await new Promise((r) => window.setTimeout(r, 0));
		}
	};
	let wordsWritten = 0;
	let longestNote: WrappedStats["longestNote"] = null;
	for (const n of inYear) {
		const w = await words(n.file);
		wordsWritten += w;
		if (w > 0 && (!longestNote || w > longestNote.words)) longestNote = { ...ref(n.file), words: w };
		await tick();
	}
	// Streaks over days with at least one new note.
	const days = Object.keys(perDay).sort();
	let longestStreak: WrappedStats["longestStreak"] = null;
	let runStart = 0;
	for (let i = 0; i < days.length; i++) {
		const continues = i > 0 && moment(days[i], DAY).diff(moment(days[i - 1], DAY), "days") === 1;
		if (!continues) runStart = i;
		const len = i - runStart + 1;
		if (!longestStreak || len > longestStreak.days) longestStreak = { days: len, start: days[runStart], end: days[i] };
	}

	const maxIndex = (arr: number[]) => arr.reduce((best, v, i) => (v > arr[best] ? i : best), 0);
	const bm = maxIndex(perMonth);
	const bw = maxIndex(weekdays);
	let busiestDay: WrappedStats["busiestDay"] = null;
	for (const [date, count] of Object.entries(perDay)) {
		if (!busiestDay || count > busiestDay.count) busiestDay = { date, count };
	}

	let topLinked: WrappedStats["topLinked"] = null;
	for (const [path, count] of backlinks) {
		if (count < 2) continue;
		if (!topLinked || count > topLinked.count) {
			const f = app.vault.getAbstractFileByPath(path);
			if (f instanceof TFile) topLinked = { ...ref(f), count };
		}
	}

	let attachments = 0;
	let canvases = 0;
	let bases = 0;
	for (const o of index.others) {
		if (!o.created || o.created.year() !== year) continue;
		if (isShareCard(o.file)) continue;
		if (o.file.extension === "canvas") canvases++;
		else if (o.file.extension === "base") bases++;
		else attachments++;
	}

	const skippedBulk = [...index.bulkDays.entries()]
		.filter(([day]) => day.startsWith(`${year}-`))
		.map(([date, count]) => ({ date, count }));
	const skippedBulkEdits = [...index.bulkEditDays].filter((d) => d.startsWith(`${year}-`)).length;

	const notesCreated = inYear.length;
	onProgress?.(toRead, toRead);

	const stats: Omit<WrappedStats, "personality"> = {
		year,
		vaultName: app.vault.getName(),
		totalNotes: index.totalNotes,
		notesCreated,
		wordsWritten,
		perMonth,
		perDay,
		activeDays: days.length,
		longestStreak,
		busiestMonth: notesCreated ? { month: bm, count: perMonth[bm] } : null,
		busiestDay,
		favoriteWeekday: notesCreated ? { weekday: bw, count: weekdays[bw] } : null,
		dailyNotes,
		attachments,
		canvases,
		bases,
		firstNote: inYear[0] ? { ...ref(inYear[0].file), date: inYear[0].dayKey } : null,
		longestNote,
		wordOfYear: wordOfYear(inYear.filter((n) => !n.daily).map((n) => n.file.basename)),
		milestone: milestoneFor(index, year),
		curatePool,
		refined,
		organized,
		topTags: [...tagCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5),
		newTags,
		topNewTags,
		linksMade,
		connected,
		topLinked,
		olderRevisited: older.length,
		grownNew,
		oldestRevisited,
		skippedBulk,
		skippedBulkEdits,
		vault: await snapshot(app, index),
		sources,
	};
	return { ...stats, personality: pickPersonality(stats) };
}
