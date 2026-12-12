/**
 * The playful stats: a named book for a word count, how long it would take to read it back,
 * the word of the year and the milestone numbers. Nothing here touches Obsidian, so it can be tested on its own.
 */

/**
 * Well-known books and roughly how many words they run to. Each threshold sits a little above the
 * commonly quoted count, so "longer than" stays true whichever edition someone has in mind.
 */
const BOOKS: [number, string][] = [
	[31_000, "Animal Farm"],
	[49_000, "The Great Gatsby"],
	[79_000, "the first Harry Potter book"],
	[98_000, "The Hobbit"],
	[126_000, "Pride and Prejudice"],
	[190_000, "Jane Eyre"],
	[215_000, "Moby-Dick"],
	[490_000, "The Lord of the Rings"],
	[600_000, "War and Peace"],
	[1_100_000, "all seven Harry Potter books put together"],
];

/** The longest well-known book a word count beats, or null when it's shorter than all of them. */
export function bookBeaten(words: number): string | null {
	let best: string | null = null;
	for (const [min, title] of BOOKS) if (words >= min) best = title;
	return best;
}

/** Average silent reading speed for adults, in words a minute. */
const READING_WPM = 238;

/** "about 7 hours 14 minutes", or null when it would take under a minute. */
export function readingTime(words: number): string | null {
	const minutes = Math.round(words / READING_WPM);
	if (minutes < 1) return null;
	const mins = (n: number) => `${n} ${n === 1 ? "minute" : "minutes"}`;
	if (minutes < 60) return `about ${mins(minutes)}`;
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	if (hours >= 10) return `about ${Math.round(minutes / 60).toLocaleString("en-US")} hours`;
	const h = `${hours} ${hours === 1 ? "hour" : "hours"}`;
	return rest ? `about ${h} ${mins(rest)}` : `about ${h}`;
}

/** Round numbers worth celebrating when a vault passes them. */
export const MILESTONES = [100, 250, 500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];

export interface WordOfYear {
	/** The word as it was most often written. */
	word: string;
	/** How many note titles it appeared in. */
	count: number;
	runnersUp: { word: string; count: number }[];
}

/** A word has to appear in at least this many titles to be the word of the year. */
export const WORD_MIN_TITLES = 3;

/**
 * Words that say nothing about a year: the little words of English and a few other languages,
 * months and weekdays (they come from dated titles), and filler like "note" and "untitled".
 */
const STOP_WORDS = new Set(
	(
		// English
		"the and for with from that this was are but not you your yours all can had her hers his him she one our ours out has have how its may who whom why " +
		"what when where which will would could should shall might must there their theirs them then than they been being into more most some such only over " +
		"very just also about after again before between both each few other same these those through under until while without within upon onto per via etc " +
		"yes yet too any does did doing done were here off own nor now ever every much many lot lots get got let use used using make made part " +
		// German
		"der die das und ist mit von für auf den dem des ein eine einer eines einem einen nicht auch sich bei aus nach wie über zum zur wird sind oder als aber noch nur war " +
		// Spanish, Portuguese, Italian
		"los las una uno unos unas del con por para que como más pero sus este esta esto entre sobre sin uma uns umas não mais dos das nos nas seu sua " +
		"gli che della delle dei degli non più sono nel nella sul sulla come " +
		// French
		"les des une aux avec pour par qui dans sur est pas plus sont ces cette mais nous vous leur " +
		// Dutch
		"het een van voor met dat niet zijn ook aan bij naar uit maar " +
		// Months and weekdays
		"january february march april june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec " +
		"monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thur thurs fri sat sun " +
		// Filler
		"note notes untitled copy new"
	).split(" "),
);

const TITLE_WORD_RE = /\p{L}[\p{L}\p{M}'’]*/gu;

/**
 * The word that shows up in the most note titles. Each title counts a word once, a plural is counted
 * with its singular when both appear ("sermons" with "sermon"), and ties go to the word that comes
 * first alphabetically. Returns null when no word appears in enough titles.
 */
export function wordOfYear(titles: string[]): WordOfYear | null {
	const perTitle: Map<string, string>[] = [];
	const vocabulary = new Set<string>();
	for (const title of titles) {
		const words = new Map<string, string>();
		for (const raw of title.match(TITLE_WORD_RE) ?? []) {
			const written = raw.replace(/['’]s$/i, "").replace(/^['’]+|['’]+$/g, "");
			const key = written.toLowerCase();
			if ([...key].length < 3 || STOP_WORDS.has(key)) continue;
			if (!words.has(key)) words.set(key, written);
			vocabulary.add(key);
		}
		perTitle.push(words);
	}

	const singular = (key: string) => (key.length > 3 && key.endsWith("s") && vocabulary.has(key.slice(0, -1)) ? key.slice(0, -1) : key);
	const counts = new Map<string, { count: number; forms: Map<string, number> }>();
	for (const words of perTitle) {
		const seen = new Set<string>();
		for (const [key, written] of words) {
			const base = singular(key);
			if (seen.has(base)) continue;
			seen.add(base);
			const entry = counts.get(base) ?? { count: 0, forms: new Map<string, number>() };
			entry.count++;
			// Remember how the singular was written; a plural only stands in when the singular never appears first.
			const form = base === key ? written : written.slice(0, -1);
			entry.forms.set(form, (entry.forms.get(form) ?? 0) + 1);
			counts.set(base, entry);
		}
	}

	const ranked = [...counts.entries()]
		.map(([key, e]) => {
			let word = key;
			let most = 0;
			for (const [form, n] of e.forms) {
				if (n > most) {
					most = n;
					word = form;
				}
			}
			return { key, word, count: e.count };
		})
		.sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

	const top = ranked[0];
	if (!top || top.count < WORD_MIN_TITLES) return null;
	return {
		word: top.word,
		count: top.count,
		runnersUp: ranked
			.slice(1, 4)
			.filter((r) => r.count >= 2)
			.map((r) => ({ word: r.word, count: r.count })),
	};
}
