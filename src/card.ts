import type { WrappedStats } from "./stats";
import { fmt, fmtShort, plural } from "./format";
import { STAGES, STAGE_ORDER } from "./flywheel";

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

/** Stage colors step from brand purple to brand blue around the wheel. */
function stageColor(i: number): string {
	const t = i / 4;
	const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
	return `rgb(${mix(195, 36)}, ${mix(34, 105)}, 255)`;
}

function drawWheel(ctx: CanvasRenderingContext2D, s: WrappedStats, cx: number, cy: number) {
	const R = 215;
	const thick = 50;
	const span = 62;
	const rad = (d: number) => (d * Math.PI) / 180;
	ctx.lineCap = "butt";
	STAGE_ORDER.forEach((id, i) => {
		const center = -54 + 72 * i;
		const from = center - span / 2;
		const score = s.flywheel.scores[id];
		ctx.lineWidth = thick;
		ctx.strokeStyle = "rgba(255,255,255,0.12)";
		ctx.beginPath();
		ctx.arc(cx, cy, R, rad(from), rad(from + span));
		ctx.stroke();
		if (score > 0) {
			ctx.strokeStyle = stageColor(i);
			ctx.beginPath();
			ctx.arc(cx, cy, R, rad(from), rad(from + (span * score) / 100));
			ctx.stroke();
		}
		const lx = cx + 300 * Math.cos(rad(center));
		const ly = cy + 300 * Math.sin(rad(center));
		const c = Math.cos(rad(center));
		const align: CanvasTextAlign = c > 0.3 ? "left" : c < -0.3 ? "right" : "center";
		text(ctx, STAGES[id].label, lx, ly - 4, { weight: 700, size: 32, align });
		text(ctx, String(score), lx, ly + 30, { weight: 600, size: 28, color: MUTED, align });
	});
	text(ctx, fmt(s.notesCreated), cx, cy + 12, { weight: 800, size: 92, align: "center" });
	text(ctx, plural(s.notesCreated, "new note", "new notes"), cx, cy + 56, { weight: 500, size: 28, color: MUTED, align: "center" });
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
	text(ctx, "VAULT WRAPPED", PAD, 128, { weight: 700, size: 28, gradient: true });
	ctx.restore();
	text(ctx, `My ${s.year} in Obsidian`, PAD, 208, { weight: 800, size: 72, maxWidth: CARD_W - PAD * 2 });

	// Archetype
	const a = s.flywheel.archetype;
	text(ctx, a.name, PAD - 2, 318, { weight: 800, size: 86, gradient: true, maxWidth: CARD_W - PAD * 2 });
	text(ctx, a.tagline, PAD, 372, { weight: 500, size: 34, color: "rgba(255,255,255,0.85)", maxWidth: CARD_W - PAD * 2 });

	// Flywheel
	drawWheel(ctx, s, CARD_W / 2, 735);

	// Stat row
	const streak = s.longestStreak?.days ?? 0;
	const grown = s.olderRevisited + s.grownNew;
	const row: [string, string][] = [
		[fmtShort(s.wordsWritten), "words written"],
		[fmtShort(s.linksMade), plural(s.linksMade, "link made", "links made")],
		[fmtShort(grown), plural(grown, "idea grown", "ideas grown")],
		[fmt(streak), "day streak"],
	];
	const colW = (CARD_W - PAD * 2) / 4;
	row.forEach(([value, label], i) => {
		const x = PAD + i * colW;
		text(ctx, value, x, 1160, { weight: 800, size: 62, maxWidth: colW - 12 });
		text(ctx, label, x, 1200, { weight: 500, size: 24, color: MUTED, maxWidth: colW - 12 });
	});

	if (opts.showTitles && s.topLinked) {
		text(ctx, `Most-linked note: ${s.topLinked.title}`, PAD, 1256, {
			weight: 600,
			size: 28,
			color: "rgba(255,255,255,0.85)",
			maxWidth: CARD_W - PAD * 2,
		});
	}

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
