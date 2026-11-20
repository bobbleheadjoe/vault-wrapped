import type { WrappedStats } from "./stats";

/** A positive, Wrapped-style note-taking personality based on what someone did most this year. */
export interface Personality {
	id: string;
	name: string;
	line: string;
}

type Input = Omit<WrappedStats, "personality">;

interface Candidate {
	id: string;
	name: string;
	/** 1.0 means the vault just meets the bar; the highest score of at least 1 wins. */
	score: (s: Input) => number;
	line: (s: Input) => string;
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Below this many new notes, everyone is an Explorer. */
export const MIN_NOTES_FOR_TYPE = 10;

const CANDIDATES: Candidate[] = [
	{
		id: "chronicler",
		name: "The Chronicler",
		score: (s) => (s.dailyNotes >= 30 ? s.dailyNotes / s.notesCreated / 0.35 : 0),
		line: (s) =>
			`You showed up for your daily notes ${fmt(s.dailyNotes)} times. Your vault is a record of your year, one day at a time.`,
	},
	{
		id: "weaver",
		name: "The Weaver",
		score: (s) => s.linksMade / s.notesCreated / 4,
		line: (s) =>
			`You don't just take notes, you weave them together. With ${(s.linksMade / s.notesCreated).toFixed(1)} links per new note, your ideas are talking to each other.`,
	},
	{
		id: "wordsmith",
		name: "The Wordsmith",
		score: (s) => s.wordsWritten / s.notesCreated / 400,
		line: (s) => `Your notes aren't scraps. At ${fmt(s.wordsWritten / s.notesCreated)} words per note, you think on the page.`,
	},
	{
		id: "gatherer",
		name: "The Gatherer",
		score: (s) => (s.attachments >= 20 ? s.attachments / s.notesCreated / 0.5 : 0),
		line: (s) => `You gather the good stuff. You saved ${fmt(s.attachments)} images and files alongside your notes.`,
	},
	{
		id: "curator",
		name: "The Curator",
		score: (s) => (s.curatePool >= 10 ? s.organized / s.curatePool / 0.6 : 0),
		line: (s) =>
			`Everything has a place. ${Math.round((s.organized / s.curatePool) * 100)}% of your new notes are tagged or have properties, so you can always find your way back.`,
	},
	{
		id: "gardener",
		name: "The Gardener",
		score: (s) => (s.longestStreak ? s.longestStreak.days / 21 : 0),
		line: (s) => `Slow and steady. A ${fmt(s.longestStreak?.days ?? 0)}-day streak says you tend your vault a little every day.`,
	},
];

const EXPLORER: Personality = {
	id: "explorer",
	name: "The Explorer",
	line: "You're just getting started, and every great vault starts small.",
};

export function pickPersonality(s: Input): Personality {
	if (s.notesCreated < MIN_NOTES_FOR_TYPE) return EXPLORER;
	let best: { c: Candidate; score: number } | null = null;
	for (const c of CANDIDATES) {
		const score = c.score(s);
		if (score >= 1 && (!best || score > best.score)) best = { c, score };
	}
	if (!best) return EXPLORER;
	return { id: best.c.id, name: best.c.name, line: best.c.line(s) };
}
