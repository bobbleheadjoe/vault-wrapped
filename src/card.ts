import type { WrappedStats } from "./stats";
import { moment } from "obsidian";
import { fmt, fmtBytes, fmtShort, plural } from "./format";

export const CARD_W = 1080;
export const CARD_H = 1350;

const PURPLE = "#C322FF";
const BLUE = "#2469FF";
const MUTED = "rgba(255,255,255,0.62)";
const FONT = `"SF Pro Display", -apple-system, BlinkMacSystemFont, system-ui, "Segoe UI", Roboto, sans-serif`;
const PAD = 88;

function font(weight: number, size: number): string {
	return `${weight} ${size}px ${FONT}`;
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
	const g = ctx.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, color);
	g.addColorStop(1, "rgba(0,0,0,0)");
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, CARD_W, CARD_H);
}

function gradientFill(ctx: CanvasRenderingContext2D, x0: number, x1: number): CanvasGradient {
	const g = ctx.createLinearGradient(x0, 0, x1, 0);
	g.addColorStop(0, PURPLE);
	g.addColorStop(1, BLUE);
	return g;
}

/** Shortens text with an ellipsis until it fits maxWidth at the current font. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
	if (ctx.measureText(text).width <= maxWidth) return text;
	let t = text;
	while (t.length > 1 && ctx.measureText(t + "…").width > maxWidth) t = t.slice(0, -1);
	return t.trimEnd() + "…";
}

function text(
	ctx: CanvasRenderingContext2D,
	value: string,
	x: number,
	y: number,
	opts: { weight: number; size: number; color?: string; gradient?: boolean; maxWidth?: number; align?: CanvasTextAlign },
) {
	ctx.font = font(opts.weight, opts.size);
	ctx.textAlign = opts.align ?? "left";
	const v = opts.maxWidth ? fit(ctx, value, opts.maxWidth) : value;
	if (opts.gradient) {
		const w = ctx.measureText(v).width;
		const left = opts.align === "center" ? x - w / 2 : x;
		ctx.fillStyle = gradientFill(ctx, left, left + w);
	} else {
		ctx.fillStyle = opts.color ?? "#fff";
	}
	ctx.fillText(v, x, y);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	const rr = Math.min(r, w / 2, h / 2);
	ctx.beginPath();
	ctx.moveTo(x + rr, y);
	ctx.arcTo(x + w, y, x + w, y + h, rr);
	ctx.arcTo(x + w, y + h, x, y + h, rr);
	ctx.arcTo(x, y + h, x, y, rr);
	ctx.arcTo(x, y, x + w, y, rr);
	ctx.closePath();
}

export interface CardOptions {
	showTitles: boolean;
}

export function renderCard(s: WrappedStats, opts: CardOptions): HTMLCanvasElement {
	const canvas = document.createElement("canvas");
	canvas.width = CARD_W;
	canvas.height = CARD_H;
	const ctx = canvas.getContext("2d");
	if (!ctx) return canvas;
	ctx.textBaseline = "alphabetic";
	const P = 80;
	const innerW = CARD_W - P * 2;

	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, CARD_W, CARD_H);
	blob(ctx, CARD_W - 60, 60, 620, "rgba(195,34,255,0.42)");
	blob(ctx, 40, CARD_H - 40, 640, "rgba(36,105,255,0.38)");

	const spaced = (label: string, y: number) => {
		ctx.save();
		// letterSpacing is supported in Chromium-based Obsidian; harmless elsewhere.
		(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "6px";
		text(ctx, label, P, y, { weight: 700, size: 24, gradient: true });
		ctx.restore();
	};

	// Header
	spaced("PRACTICAL PKM WRAPPED", 108);
	text(ctx, `My ${s.year} in Obsidian`, P, 176, { weight: 800, size: 62, maxWidth: innerW });

	// This year: hero number
	text(ctx, fmt(s.notesCreated), P - 4, 336, { weight: 800, size: 160, gradient: true });
	text(ctx, plural(s.notesCreated, "new note this year", "new notes this year"), P, 384, { weight: 700, size: 36 });

	// This year: four stats in a row
	const col4 = innerW / 4;
	const streak = s.longestStreak?.days ?? 0;
	const year: [string, string][] = [
		[fmtShort(s.wordsWritten), "words written"],
		[fmtShort(s.linksMade), plural(s.linksMade, "link made", "links made")],
		[fmt(streak), "day streak"],
		[fmt(s.activeDays), plural(s.activeDays, "active day", "active days")],
	];
	year.forEach(([value, label], i) => {
		const x = P + i * col4;
		text(ctx, value, x, 484, { weight: 800, size: 54, maxWidth: col4 - 14 });
		text(ctx, label, x, 518, { weight: 500, size: 22, color: MUTED, maxWidth: col4 - 14 });
	});

	// This year: notes per month
	const chartTop = 556;
	const chartH = 92;
	const gap = 12;
	const barW = (innerW - gap * 11) / 12;
	const max = Math.max(1, ...s.perMonth);
	const months = "JFMAMJJASOND";
	for (let i = 0; i < 12; i++) {
		const h = Math.max(5, (s.perMonth[i] / max) * chartH);
		const x = P + i * (barW + gap);
		const g = ctx.createLinearGradient(0, chartTop + chartH - h, 0, chartTop + chartH);
		g.addColorStop(0, PURPLE);
		g.addColorStop(1, BLUE);
		ctx.fillStyle = s.perMonth[i] ? g : "rgba(255,255,255,0.14)";
		roundRect(ctx, x, chartTop + chartH - h, barW, h, 7);
		ctx.fill();
		text(ctx, months[i], x + barW / 2, chartTop + chartH + 32, { weight: 600, size: 20, color: MUTED, align: "center" });
	}

	// All time: the whole vault
	const v = s.vault;
	spaced("MY VAULT, ALL TIME", 762);
	const tiles: [number, string, string][] = [
		[v.notes, "note", "notes"],
		[v.folders, "folder", "folders"],
		[v.links, "link", "links"],
		[v.tags, "tag", "tags"],
		[v.files, "image or file", "images and files"],
		[v.communityPlugins, "plugin", "plugins"],
	];
	const extras: [number, string, string][] = [
		[v.canvases, "canvas", "canvases"],
		[v.bases, "base", "bases"],
		[v.unwritten, "note to write", "notes to write"],
		[v.corePlugins, "core plugin", "core plugins"],
		[v.snippets, "CSS snippet", "CSS snippets"],
	];
	for (const e of extras) if (tiles.length < 8 && e[0] > 0) tiles.push(e);
	tiles.forEach(([value, one, many], i) => {
		const x = P + (i % 4) * col4;
		const y = 836 + Math.floor(i / 4) * 104;
		text(ctx, fmtShort(value), x, y, { weight: 800, size: 46, maxWidth: col4 - 14 });
		text(ctx, plural(value, one, many), x, y + 32, { weight: 500, size: 21, color: MUTED, maxWidth: col4 - 14 });
	});

	// All time: one line of context
	const bits: string[] = [];
	if (v.since) {
		const since = moment(v.since, "YYYY-MM-DD");
		bits.push(`Since ${since.format("MMMM YYYY")}`);
	}
	bits.push(v.theme ? `${v.theme} theme` : "Default theme");
	bits.push(fmtBytes(v.sizeBytes));
	text(ctx, bits.join("  ·  "), P, 1020, { weight: 500, size: 24, color: "rgba(255,255,255,0.75)", maxWidth: innerW });

	// Personality and a highlight
	const lowerY = 1150;
	const colX = [P, CARD_W / 2 + 20];
	const colW = CARD_W / 2 - P - 10;
	const highlights: [string, string][] = [["Note-taking personality", s.personality.name]];
	if (opts.showTitles && s.topLinked) highlights.push(["Most-linked note", s.topLinked.title]);
	else if (s.topTags.length) highlights.push(["Top tag", "#" + s.topTags[0].tag.replace(/^#/, "")]);
	else if (s.busiestDay) highlights.push(["Biggest day", `${fmt(s.busiestDay.count)} notes`]);
	highlights.slice(0, 2).forEach(([label, value], i) => {
		text(ctx, label, colX[i], lowerY, { weight: 500, size: 26, color: MUTED });
		text(ctx, value, colX[i], lowerY + 58, { weight: 800, size: 50, gradient: i === 0, maxWidth: colW });
	});

	// Footer
	text(ctx, "Made with Practical PKM Wrapped  ·  practicalpkm.com", CARD_W / 2, CARD_H - 40, {
		weight: 500,
		size: 24,
		color: "rgba(255,255,255,0.5)",
		align: "center",
	});

	return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't create the image."))), "image/png");
	});
}
