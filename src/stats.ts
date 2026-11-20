import { App, CachedMetadata, TFile, getAllTags, moment } from "obsidian";
import { DateResolver, DateSource, Moment, getDailyConfig, getTemplateFolders } from "./dates";
import { countWords } from "./word-count";
import { BENCHMARKS, FlywheelResult, scoreFlywheel } from "./flywheel";
import { WrappedSettings, parseList } from "./settings";

/** A day where at least this many notes only have file-system dates looks like an import or a sync, not writing. */
export const BULK_DAY_MIN = 50;

export interface NoteEntry {
	file: TFile;
	created: Moment;
	dayKey: string;
	source: DateSource;
	daily: boolean;
}

export interface OtherEntry {
	file: TFile;
	created: Moment;
}

export interface VaultIndex {
	notes: NoteEntry[];
	others: OtherEntry[];
	/** Days (YYYY-MM-DD) whose file-dated notes look like a bulk import. */
	bulkDays: Map<string, number>;
	/** Days where 50+ older notes were all last modified, like a find-and-replace or a sync. */
	bulkEditDays: Set<string>;
	/** Lowercased property names that only record when a note was created. */
	dateProps: Set<string>;
	totalNotes: number;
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
	// Curate
	curatePool: number;
	refined: number;
	organized: number;
	topTags: { tag: string; count: number }[];
	newTags: number;
	// Connect
	linksMade: number;
	connected: number;
	topLinked: (NoteRef & { count: number }) | null;
	// Cultivate
	olderRevisited: number;
	grownNew: number;
	oldestRevisited: (NoteRef & { year: number }) | null;
	nonDailyNotes: number;
	// Create
	pieces: number;
	published: number;
	biggestPiece: (NoteRef & { words: number }) | null;
	skippedBulk: { date: string; count: number }[];
	skippedBulkEdits: number;
	sources: Record<DateSource, number>;
	flywheel: FlywheelResult;
}

const DAY = "YYYY-MM-DD";

function makeExcluder(folders: string[]): (path: string) => boolean {
	const clean = folders.map((f) => f.replace(/^\/+|\/+$/g, "")).filter((f) => f.length > 0);
	return (path) => clean.some((f) => path === f || path.startsWith(f + "/"));
}

export function buildIndex(app: App, settings: WrappedSettings): VaultIndex {
	const excluded = makeExcluder([...parseList(settings.excludedFolders, /\n/), ...getTemplateFolders(app)]);
	const propNames = parseList(settings.createdProperties, /,/);
	const resolver = new DateResolver(app, propNames, getDailyConfig(app));

	const notes: NoteEntry[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		if (excluded(file.path)) continue;
		const r = resolver.resolve(file);
		notes.push({ file, created: r.created, dayKey: r.created.format(DAY), source: r.source, daily: r.daily });
	}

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
		const day = moment(n.file.stat.mtime).format(DAY);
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
	return { notes, others, bulkDays, bulkEditDays, dateProps, totalNotes: notes.length };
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

/** Frontmatter keys that don't count as curating a note. */
const PASSIVE_PROPS = new Set(["position", "aliases", "alias", "cssclasses", "cssclass", "tags", "tag", "date", "updated", "modified", "last modified", "date modified"]);
const DONE_STATUSES = new Set(["published", "shipped", "posted", "done", "complete", "completed", "finished"]);
const DONE_TAGS = new Set(["#published", "#shipped", "#posted"]);

function isPublished(cache: CachedMetadata | null, tags: Set<string>): boolean {
	for (const t of tags) if (DONE_TAGS.has(t)) return true;
	const fm = cache?.frontmatter;
	if (!fm) return false;
	for (const [key, value] of Object.entries(fm)) {
		const k = key.toLowerCase();
		if ((k === "published" || k === "publish" || k === "shipped") && value === true) return true;
		if (k === "status" && typeof value === "string" && DONE_STATUSES.has(value.trim().toLowerCase())) return true;
	}
	return false;
}

function lowerTags(cache: CachedMetadata | null): Set<string> {
	const out = new Set<string>();
	if (cache) for (const t of getAllTags(cache) ?? []) out.add(t.toLowerCase());
	return out;
}

export async function computeStats(
	app: App,
	index: VaultIndex,
	year: number,
	wordCache: Map<string, number>,
	onProgress?: (done: number, total: number) => void,
): Promise<WrappedStats> {
	const B = BENCHMARKS;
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
	const pieceCandidates: { n: NoteEntry; published: boolean }[] = [];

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
			const mDay = moment(mtime).format(DAY);
			if (mDay > n.dayKey && !index.bulkEditDays.has(mDay)) refined++;
			const activeProps = Object.keys(cache?.frontmatter ?? {}).filter(
				(k) => !PASSIVE_PROPS.has(k.toLowerCase()) && !index.dateProps.has(k.toLowerCase()),
			);
			if (tags.size > 0 || activeProps.length > 0) organized++;
			if (mtime - n.created.valueOf() >= B.growDays * 86_400_000 && !index.bulkEditDays.has(mDay)) grownNew++;
			pieceCandidates.push({ n, published: isPublished(cache, tags) });
		}
	}

	// Cultivate: older notes you came back to and edited this year.
	const older = index.notes.filter((n) => {
		if (n.daily || isBulk(index, n) || n.created.valueOf() >= yearStart) return false;
		const m = n.file.stat.mtime;
		return m >= yearStart && m < yearEnd && !index.bulkEditDays.has(moment(m).format(DAY));
	});
	let oldestRevisited: WrappedStats["oldestRevisited"] = null;
	for (const n of older) {
		if (!oldestRevisited || n.created.year() < oldestRevisited.year) oldestRevisited = { ...ref(n.file), year: n.created.year() };
		const cache = app.metadataCache.getFileCache(n.file);
		pieceCandidates.push({ n, published: isPublished(cache, lowerTags(cache)) });
	}

	// Tags that never appeared in a note created before this year.
	const olderTags = new Set<string>();
	for (const n of index.notes) {
		if (n.created.valueOf() >= yearStart) continue;
		for (const t of lowerTags(app.metadataCache.getFileCache(n.file))) olderTags.add(t);
	}
	let newTags = 0;
	for (const key of tagCounts.keys()) if (!olderTags.has(key)) newTags++;

	// Words: every new note, plus revisited older notes (to find substantial pieces).
	const toRead = inYear.length + older.length;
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
	const inYearSet = new Set(inYear);
	let pieces = 0;
	let published = 0;
	let biggestPiece: WrappedStats["biggestPiece"] = null;
	for (const c of pieceCandidates) {
		const w = await words(c.n.file);
		if (!inYearSet.has(c.n)) await tick();
		if (c.published) published++;
		if (c.published || w >= B.pieceWords) {
			pieces++;
			if (!biggestPiece || w > biggestPiece.words) biggestPiece = { ...ref(c.n.file), words: w };
		}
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
		if (o.created.year() !== year) continue;
		// Don't count the share cards Vault Wrapped saved itself.
		if (o.file.extension === "png" && o.file.basename.startsWith("Vault Wrapped ")) continue;
		if (o.file.extension === "canvas") canvases++;
		else if (o.file.extension === "base") bases++;
		else attachments++;
	}

	const skippedBulk = [...index.bulkDays.entries()]
		.filter(([day]) => day.startsWith(`${year}-`))
		.map(([date, count]) => ({ date, count }));
	const skippedBulkEdits = [...index.bulkEditDays].filter((d) => d.startsWith(`${year}-`)).length;

	const notesCreated = inYear.length;
	const nonDailyNotes = index.notes.filter((n) => !n.daily && !isBulk(index, n) && n.created.valueOf() < yearEnd).length;
	const shareOf = (n: number, of: number) => (of > 0 ? n / of : 0);

	const flywheel = scoreFlywheel({
		notesCreated,
		activeDays: days.length,
		refinedShare: shareOf(refined, curatePool),
		organizedShare: shareOf(organized, curatePool),
		connectedShare: shareOf(connected, notesCreated),
		linksPerNote: shareOf(linksMade, notesCreated),
		cultivated: older.length + grownNew,
		nonDailyNotes,
		pieces,
	});
	onProgress?.(toRead, toRead);

	return {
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
		curatePool,
		refined,
		organized,
		topTags: [...tagCounts.values()].sort((a, b) => b.count - a.count).slice(0, 5),
		newTags,
		linksMade,
		connected,
		topLinked,
		olderRevisited: older.length,
		grownNew,
		oldestRevisited,
		nonDailyNotes,
		pieces,
		published,
		biggestPiece,
		skippedBulk,
		skippedBulkEdits,
		sources,
		flywheel,
	};
}
