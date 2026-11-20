import type { WrappedStats } from "./stats";
import { fmt, fmtShort, monthName, plural } from "./format";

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

	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, CARD_W, CARD_H);
	blob(ctx, CARD_W - 60, 60, 620, "rgba(195,34,255,0.42)");
	blob(ctx, 40, CARD_H - 40, 640, "rgba(36,105,255,0.38)");

	// Header
	ctx.save();
	// letterSpacing is supported in Chromium-based Obsidian; harmless elsewhere.
	(ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "6px";
	text(ctx, "VAULT WRAPPED", PAD, 150, { weight: 700, size: 28, gradient: true });
	ctx.restore();
	text(ctx, `My ${s.year} in Obsidian`, PAD, 232, { weight: 800, size: 76, maxWidth: CARD_W - PAD * 2 });

	// Hero number
	text(ctx, fmt(s.notesCreated), PAD - 6, 470, { weight: 800, size: 230, gradient: true });
	text(ctx, plural(s.notesCreated, "new note", "new notes"), PAD, 540, { weight: 700, size: 46 });

	// Stat grid
	const colX = [PAD, CARD_W / 2 + 20];
	const streak = s.longestStreak?.days ?? 0;
	const grid: [string, string][] = [
		[fmtShort(s.wordsWritten), "words written"],
		[fmt(streak), "day streak"],
		[fmtShort(s.linksMade), plural(s.linksMade, "link made", "links made")],
		[fmt(s.activeDays), plural(s.activeDays, "day with a new note", "days with new notes")],
	];
	grid.forEach(([value, label], i) => {
		const x = colX[i % 2];
		const y = 700 + Math.floor(i / 2) * 150;
		text(ctx, value, x, y, { weight: 800, size: 84 });
		text(ctx, label, x, y + 44, { weight: 500, size: 30, color: MUTED, maxWidth: CARD_W / 2 - PAD });
	});

	// Notes per month
	const chartTop = 960;
	const chartH = 120;
	const chartW = CARD_W - PAD * 2;
	const gap = 14;
	const barW = (chartW - gap * 11) / 12;
	const max = Math.max(1, ...s.perMonth);
	const months = "JFMAMJJASOND";
	for (let i = 0; i < 12; i++) {
		const h = Math.max(6, (s.perMonth[i] / max) * chartH);
		const x = PAD + i * (barW + gap);
		const g = ctx.createLinearGradient(0, chartTop + chartH - h, 0, chartTop + chartH);
		g.addColorStop(0, PURPLE);
		g.addColorStop(1, BLUE);
		ctx.fillStyle = s.perMonth[i] ? g : "rgba(255,255,255,0.14)";
		roundRect(ctx, x, chartTop + chartH - h, barW, h, 8);
		ctx.fill();
		text(ctx, months[i], x + barW / 2, chartTop + chartH + 40, { weight: 600, size: 24, color: MUTED, align: "center" });
	}

	// Two highlights
	const lowerY = 1196;
	const colW = CARD_W / 2 - PAD - 10;
	const highlights: [string, string][] = [];
	if (s.busiestMonth) highlights.push(["Busiest month", monthName(s.busiestMonth.month)]);
	if (opts.showTitles && s.topLinked) highlights.push(["Most-linked note", s.topLinked.title]);
	else if (s.topTags.length) highlights.push(["Top tag", "#" + s.topTags[0].tag.replace(/^#/, "")]);
	else if (s.busiestDay) highlights.push(["Biggest day", `${fmt(s.busiestDay.count)} notes`]);
	highlights.slice(0, 2).forEach(([label, value], i) => {
		text(ctx, label, colX[i], lowerY, { weight: 500, size: 28, color: MUTED });
		text(ctx, value, colX[i], lowerY + 62, { weight: 800, size: 52, gradient: i === 0, maxWidth: colW });
	});

	// Footer
	text(ctx, "Made with Vault Wrapped  ·  practicalpkm.com", CARD_W / 2, CARD_H - 40, {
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
