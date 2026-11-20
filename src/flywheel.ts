/**
 * The Creativity Flywheel, scored from what a vault actually did in a year.
 *
 * Stage names, archetypes and copy match the Creativity Flywheel Diagnostic
 * (flywheel.practicalpkm.com, ~/Documents/Claude/creativity-flywheel/lib/flywheel.ts)
 * so both tools give the same answer in the same words. Keep them in sync.
 */

export type StageId = "capture" | "curate" | "connect" | "cultivate" | "create";

export const STAGE_ORDER: StageId[] = ["capture", "curate", "connect", "cultivate", "create"];

export const DIAGNOSTIC_URL = "https://flywheel.practicalpkm.com";

export interface Stage {
	id: StageId;
	label: string;
	desc: string;
	blurb: string;
	/** Lucide icon name, rendered with Obsidian's setIcon. */
	icon: string;
}

export const STAGES: Record<StageId, Stage> = {
	capture: {
		id: "capture",
		label: "Capture",
		desc: "Capture what resonates",
		blurb: "Getting ideas, links, and sparks into a system you trust.",
		icon: "magnet",
	},
	curate: {
		id: "curate",
		label: "Curate",
		desc: "Curate what's useful",
		blurb: "Revisiting, pruning, and refining what you captured.",
		icon: "scissors",
	},
	connect: {
		id: "connect",
		label: "Connect",
		desc: "Connect for context",
		blurb: "Linking notes so ideas collide and compound.",
		icon: "link",
	},
	cultivate: {
		id: "cultivate",
		label: "Cultivate",
		desc: "Cultivate for understanding",
		blurb: "Developing rough sparks into something substantial.",
		icon: "sprout",
	},
	create: {
		id: "create",
		label: "Create",
		desc: "Create something original",
		blurb: "Turning developed ideas into finished work you share.",
		icon: "pen-line",
	},
};

export type ArchetypeId = "firehose" | "hoarder" | "librarian" | "dreamer" | "perfectionist" | "prolific" | "starting";

export interface Archetype {
	id: ArchetypeId;
	stage: StageId | null;
	name: string;
	tagline: string;
	summary: string;
	fix: string;
}

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
	firehose: {
		id: "firehose",
		stage: "capture",
		name: "The Firehose",
		tagline: "Too much coming in, no system to catch it.",
		summary:
			"You're drinking from a firehose — so much rushing in that nothing sticks. Without a reliable system to catch what resonates, the good ideas wash past before you can use them.",
		fix: "Build a single, frictionless capture inbox — one place you trust completely, reachable in two seconds from anywhere. Don't organize at capture time; just catch what resonates in one spot and sort later. A messy inbox beats a brilliant idea you forgot.",
	},
	hoarder: {
		id: "hoarder",
		stage: "curate",
		name: "The Hoarder",
		tagline: "You collect, but you never come back.",
		summary:
			"You capture everything and let go of nothing, so your system has quietly become a pile you collect but never come back to.",
		fix: "Schedule a recurring weekly review — 20 minutes to revisit what you captured, delete the noise, and promote the gems. Curation is the habit that turns a junk drawer into a toolbox.",
	},
	librarian: {
		id: "librarian",
		stage: "connect",
		name: "The Librarian",
		tagline: "Beautifully organized. Never synthesized.",
		summary:
			"Your notes are tidy and well-filed, but they sit in isolation — you've built a library when what you need is a thinking tool.",
		fix: 'Stop filing, start linking. Every time you process a note, ask "what does this remind me of?" and link it to at least one other note. Connections — not folders — are where new ideas are born.',
	},
	dreamer: {
		id: "dreamer",
		stage: "cultivate",
		name: "The Dreamer",
		tagline: "Great ideas that never grow up.",
		summary:
			"You're never short on exciting ideas — but they tend to stay sparks, cooling off before they ever grow into something real.",
		fix: "Pick ONE idea and give it a home where it can grow — a dedicated note you return to and add to over weeks. Cultivation is unglamorous: it's revisiting the same seed until it's strong enough to build on. Choose one, and tend it.",
	},
	perfectionist: {
		id: "perfectionist",
		stage: "create",
		name: "The Perfectionist",
		tagline: "Polished work that no one ever sees.",
		summary:
			"You do all the hard work of capturing, curating, and developing your ideas — and then stop just short of actually shipping them.",
		fix: "Ship something small this week — imperfect, unfinished, smaller than you'd like. Publishing is a muscle, and the only way to build it is reps. Done and shared beats perfect and hidden, every time.",
	},
	prolific: {
		id: "prolific",
		stage: null,
		name: "The Prolific Creator",
		tagline: "No bottleneck — your flywheel is already spinning.",
		summary:
			"There's no weak link in your flywheel — you capture, curate, connect, cultivate, and create, and it's all working together.",
		fix: "Don't coast. At this point your biggest risk isn't a weak stage — it's complacency or burnout. Keep your output consistent (consistency beats intensity), give a little extra attention to whichever stage scored lowest, and let the compound effect do its work.",
	},
	starting: {
		id: "starting",
		stage: null,
		name: "Just Getting Started",
		tagline: "Every flywheel starts with a single turn.",
		summary:
			"There isn't much in your vault from this year yet, so it's too early to find your bottleneck. That's fine: the hard part of a flywheel is getting it started.",
		fix: "Build a single, frictionless capture inbox — one place you trust completely, reachable in two seconds from anywhere. Catch what resonates in one spot and sort later. Once notes are flowing in, the rest of the wheel has something to work with.",
	},
};

/** Same rules as the diagnostic: weakest stage is the bottleneck, ties go upstream, 70+ everywhere is prolific. */
export const STAGE_TIE_TOLERANCE = 10;
export const STRONG_THRESHOLD = 70;
/** Below this many new notes, the year is too thin to score. */
export const MIN_NOTES_TO_SCORE = 10;

/**
 * What "strong" (100) looks like for one year of a vault. These are first
 * guesses, meant to be tuned against real vaults.
 */
export const BENCHMARKS = {
	/** Capture: new notes, and days with at least one new note. */
	captureNotes: 250,
	captureDays: 150,
	/** Curate: share of new notes edited again on a later day, and share tagged or given properties. */
	curateRefined: 0.4,
	curateOrganized: 0.6,
	/** Connect: share of new notes linked to or from another note, and links per new note. */
	connectShare: 0.7,
	connectPerNote: 3,
	/** Cultivate: notes grown over time, against this share of all non-daily notes (minimum count below). */
	cultivateShare: 0.08,
	cultivateMin: 20,
	/** Create: substantial pieces in a year (two a month). */
	createPieces: 24,
	/** A note this long counts as a substantial piece. */
	pieceWords: 600,
	/** A new note still being edited this many days after it was created has been cultivated. */
	growDays: 7,
};

export interface FlywheelInputs {
	notesCreated: number;
	activeDays: number;
	refinedShare: number;
	organizedShare: number;
	connectedShare: number;
	linksPerNote: number;
	cultivated: number;
	nonDailyNotes: number;
	pieces: number;
}

export interface FlywheelResult {
	scores: Record<StageId, number>;
	bottleneck: StageId;
	strongest: StageId;
	isProlific: boolean;
	archetype: Archetype;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

export function scoreFlywheel(i: FlywheelInputs): FlywheelResult {
	const B = BENCHMARKS;
	const scores: Record<StageId, number> = {
		capture: Math.round(100 * (0.5 * clamp01(i.notesCreated / B.captureNotes) + 0.5 * clamp01(i.activeDays / B.captureDays))),
		curate: Math.round(100 * (0.6 * clamp01(i.refinedShare / B.curateRefined) + 0.4 * clamp01(i.organizedShare / B.curateOrganized))),
		connect: Math.round(100 * (0.6 * clamp01(i.connectedShare / B.connectShare) + 0.4 * clamp01(i.linksPerNote / B.connectPerNote))),
		cultivate: Math.round(100 * clamp01(i.cultivated / Math.max(B.cultivateMin, B.cultivateShare * i.nonDailyNotes))),
		create: Math.round(100 * clamp01(i.pieces / B.createPieces)),
	};

	const min = Math.min(...STAGE_ORDER.map((s) => scores[s]));
	const bottleneck = STAGE_ORDER.find((s) => scores[s] <= min + STAGE_TIE_TOLERANCE) ?? "capture";
	const max = Math.max(...STAGE_ORDER.map((s) => scores[s]));
	const strongest = STAGE_ORDER.find((s) => scores[s] === max) ?? "capture";
	const isProlific = scores[bottleneck] >= STRONG_THRESHOLD;

	const byStage: Record<StageId, ArchetypeId> = {
		capture: "firehose",
		curate: "hoarder",
		connect: "librarian",
		cultivate: "dreamer",
		create: "perfectionist",
	};
	let archetype = isProlific ? ARCHETYPES.prolific : ARCHETYPES[byStage[bottleneck]];
	if (i.notesCreated < MIN_NOTES_TO_SCORE) archetype = ARCHETYPES.starting;

	return { scores, bottleneck, strongest, isProlific, archetype };
}
