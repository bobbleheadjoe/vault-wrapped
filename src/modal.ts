import { App, Modal, Notice, moment, setIcon } from "obsidian";
import type VaultWrappedPlugin from "../main";
import { VaultIndex, WrappedStats, availableYears, buildIndex, computeStats } from "./stats";
import { canvasToBlob, renderCard } from "./card";
import { fmt, monthName, niceDate, plural, weekdayName, wordsComparison } from "./format";
import { BENCHMARKS, DIAGNOSTIC_URL, STAGES, STAGE_ORDER, StageId } from "./flywheel";

interface Slide {
	id: string;
	variant: number;
	render: (el: HTMLElement, s: WrappedStats) => void;
}

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

export class WrappedModal extends Modal {
	private index: VaultIndex | null = null;
	private stats: WrappedStats | null = null;
	private slides: Slide[] = [];
	private current = 0;
	private year: number;
	private years: number[] = [];
	private wordCache = new Map<string, number>();
	private showTitles: boolean;
	private stage!: HTMLElement;
	private progress!: HTMLElement;
	private loadToken = 0;

	constructor(
		app: App,
		private plugin: VaultWrappedPlugin,
		year?: number,
	) {
		super(app);
		const now = moment();
		// In January, people want the year that just ended.
		this.year = year ?? (now.month() === 0 ? now.year() - 1 : now.year());
		this.showTitles = plugin.settings.showTitlesOnCard;
	}

	onOpen() {
		this.modalEl.addClass("vault-wrapped-modal");
		const { contentEl } = this;
		contentEl.empty();
		this.progress = contentEl.createDiv("vw-progress");
		this.stage = contentEl.createDiv("vw-stage");
		contentEl.addEventListener("click", (e) => this.onClick(e));
		this.scope.register([], "ArrowRight", () => {
			this.go(1);
			return false;
		});
		this.scope.register([], "ArrowLeft", () => {
			this.go(-1);
			return false;
		});

		this.index = buildIndex(this.app, this.plugin.settings);
		this.years = availableYears(this.index);
		if (this.years.length && !this.years.includes(this.year)) this.year = this.years[0];
		void this.load();
	}

	onClose() {
		this.loadToken++;
		this.contentEl.empty();
	}

	/** For testing and the command palette: jump to a slide by id. */
	showSlide(id: string): boolean {
		const i = this.slides.findIndex((s) => s.id === id);
		if (i < 0) return false;
		this.show(i);
		return true;
	}

	private async load() {
		const token = ++this.loadToken;
		this.slides = [];
		this.progress.empty();
		this.stage.empty();
		const loading = this.stage.createDiv("vw-slide vw-v0 vw-loading");
		loading.createDiv({ cls: "vw-label", text: "Vault Wrapped" });
		loading.createDiv({ cls: "vw-title", text: `Unwrapping ${this.year}…` });
		const status = loading.createDiv({ cls: "vw-sub" });

		const index = this.index;
		if (!index) return;
		const stats = await computeStats(this.app, index, this.year, this.wordCache, (done, total) => {
			if (token === this.loadToken && total > 200) status.setText(`Reading ${fmt(done)} of ${fmt(total)} notes`);
		});
		if (token !== this.loadToken) return;
		this.stats = stats;
		this.slides = this.buildSlides(stats);
		this.show(0);
	}

	private onClick(e: MouseEvent) {
		const t = e.target as HTMLElement;
		if (t.closest("button, a, select, input, label, .vw-link, .vw-no-nav, .modal-close-button")) return;
		if (!this.slides.length) return;
		const rect = this.contentEl.getBoundingClientRect();
		this.go(e.clientX - rect.left < rect.width / 3 ? -1 : 1);
	}

	private go(delta: number) {
		const next = this.current + delta;
		if (next < 0 || next >= this.slides.length) return;
		this.show(next);
	}

	private show(i: number) {
		const stats = this.stats;
		if (!stats) return;
		this.current = i;
		const slide = this.slides[i];
		this.stage.empty();
		const el = this.stage.createDiv({ cls: `vw-slide vw-v${slide.variant} vw-${slide.id}` });
		slide.render(el, stats);
		this.renderProgress();
		this.animateCounts(el);
	}

	private renderProgress() {
		this.progress.empty();
		this.slides.forEach((_, i) => this.progress.createSpan({ cls: i <= this.current ? "is-done" : "" }));
	}

	private animateCounts(el: HTMLElement) {
		const nodes = Array.from(el.querySelectorAll<HTMLElement>("[data-count]"));
		const instant = reducedMotion();
		for (const node of nodes) {
			const target = Number(node.dataset.count ?? 0);
			const suffix = node.dataset.suffix ?? "";
			if (instant || target === 0) {
				node.setText(fmt(target) + suffix);
				continue;
			}
			const start = performance.now();
			const dur = 900;
			const tick = (now: number) => {
				if (!node.isConnected) return;
				const p = Math.min(1, (now - start) / dur);
				const eased = 1 - Math.pow(1 - p, 3);
				node.setText(fmt(target * eased) + suffix);
				if (p < 1) window.requestAnimationFrame(tick);
			};
			window.requestAnimationFrame(tick);
		}
	}

	// ---------- building blocks ----------

	private label(el: HTMLElement, text: string) {
		el.createDiv({ cls: "vw-label", text });
	}

	private big(el: HTMLElement, value: number, unit?: string, suffix = "") {
		const wrap = el.createDiv("vw-hero");
		const cls = fmt(value).length >= 8 ? "vw-big is-long" : "vw-big";
		wrap.createDiv({ cls, text: "0" + suffix, attr: { "data-count": String(Math.round(value)), "data-suffix": suffix } });
		if (unit) wrap.createDiv({ cls: "vw-unit", text: unit });
	}

	private sub(el: HTMLElement, text?: string): HTMLElement {
		return el.createDiv({ cls: "vw-sub", text });
	}

	private noteLink(el: HTMLElement, title: string, path: string) {
		const a = el.createSpan({ cls: "vw-link", text: title });
		a.addEventListener("click", () => {
			this.close();
			void this.app.workspace.openLinkText(path, "", true);
		});
	}

	private stat(grid: HTMLElement, value: number, label: string) {
		const cell = grid.createDiv("vw-stat");
		cell.createDiv({ cls: "vw-stat-value", text: "0", attr: { "data-count": String(Math.round(value)) } });
		cell.createDiv({ cls: "vw-stat-label", text: label });
	}

	// ---------- slides ----------

	private buildSlides(s: WrappedStats): Slide[] {
		const slides: Slide[] = [{ id: "intro", variant: 0, render: (el) => this.intro(el, s) }];
		if (s.notesCreated === 0) {
			slides.push({ id: "empty", variant: 1, render: (el) => this.empty(el, s) });
			return slides;
		}
		slides.push({ id: "capture", variant: 1, render: (el) => this.capture(el, s) });
		slides.push({ id: "curate", variant: 2, render: (el) => this.curate(el, s) });
		slides.push({ id: "connect", variant: 3, render: (el) => this.connect(el, s) });
		slides.push({ id: "cultivate", variant: 1, render: (el) => this.cultivate(el, s) });
		slides.push({ id: "create", variant: 2, render: (el) => this.create(el, s) });
		slides.push({ id: "rhythm", variant: 3, render: (el) => this.rhythm(el, s) });
		slides.push({ id: "flywheel", variant: 0, render: (el) => this.flywheel(el, s) });
		slides.push({ id: "next", variant: 1, render: (el) => this.nextTurn(el, s) });
		slides.push({ id: "share", variant: 4, render: (el) => this.share(el, s) });
		return slides;
	}

	private intro(el: HTMLElement, s: WrappedStats) {
		this.label(el, "Vault Wrapped");
		el.createDiv({ cls: "vw-title", text: `Your ${s.year} in Obsidian` });
		this.sub(el, `How ${s.vaultName} spun the Creativity Flywheel this year: capture, curate, connect, cultivate, create.`);
		if (this.years.length > 1) {
			const row = el.createDiv("vw-year-row");
			row.createSpan({ text: "Year" });
			const select = row.createEl("select", { cls: "vw-year" });
			for (const y of this.years) select.createEl("option", { value: String(y), text: String(y) });
			select.value = String(s.year);
			select.addEventListener("change", () => {
				this.year = Number(select.value);
				void this.load();
			});
		}
		el.createDiv({ cls: "vw-hint", text: "Tap or press → to begin" });
	}

	private empty(el: HTMLElement, s: WrappedStats) {
		el.createDiv({ cls: "vw-title", text: `No new notes in ${s.year} yet` });
		this.sub(el, "Pick another year on the first slide, or check the excluded folders in the plugin settings.");
	}

	/** Shared header and strength meter for the five stage slides. */
	private stageSlide(el: HTMLElement, s: WrappedStats, id: StageId, body: (el: HTMLElement) => void) {
		const stage = STAGES[id];
		const head = el.createDiv("vw-stage-head");
		const icon = head.createSpan("vw-stage-icon");
		setIcon(icon, stage.icon);
		head.createSpan({ cls: "vw-label", text: `${STAGE_ORDER.indexOf(id) + 1} of 5 · ${stage.label}` });
		el.createDiv({ cls: "vw-stage-desc", text: stage.desc });
		body(el);
		const meter = el.createDiv("vw-meter");
		const top = meter.createDiv("vw-meter-top");
		top.createSpan({ text: `${stage.label} strength` });
		top.createSpan({ cls: "vw-meter-score", text: `${s.flywheel.scores[id]}` });
		meter.createDiv("vw-meter-track").createDiv("vw-meter-fill").style.width = `${s.flywheel.scores[id]}%`;
	}

	private capture(el: HTMLElement, s: WrappedStats) {
		this.stageSlide(el, s, "capture", (el) => {
			this.big(el, s.notesCreated, plural(s.notesCreated, "new note", "new notes"));
			const extra = s.attachments ? `, plus ${fmt(s.attachments)} ${plural(s.attachments, "image or file", "images and files")}` : "";
			this.sub(el, `You captured something on ${fmt(s.activeDays)} ${plural(s.activeDays, "day", "days")}${extra}.`);
			const bars = el.createDiv("vw-bars");
			const max = Math.max(1, ...s.perMonth);
			s.perMonth.forEach((count, i) => {
				const col = bars.createDiv("vw-bar-col");
				const bar = col.createDiv({ cls: count ? "vw-bar" : "vw-bar is-empty" });
				bar.style.height = `${Math.max(3, (count / max) * 100)}%`;
				bar.setAttr("aria-label", `${monthName(i)}: ${count}`);
				col.createDiv({ cls: "vw-bar-label", text: "JFMAMJJASOND"[i] });
			});
			if (s.busiestMonth) {
				this.sub(el, `${monthName(s.busiestMonth.month)} was your busiest month, with ${fmt(s.busiestMonth.count)} new ${plural(s.busiestMonth.count, "note", "notes")}.`);
			}
		});
	}

	private curate(el: HTMLElement, s: WrappedStats) {
		this.stageSlide(el, s, "curate", (el) => {
			const pct = s.curatePool ? Math.round((s.refined / s.curatePool) * 100) : 0;
			this.big(el, pct, "of your new notes got a second pass", "%");
			const org = s.curatePool ? Math.round((s.organized / s.curatePool) * 100) : 0;
			this.sub(el, `You came back and edited them on a later day. ${org}% are tagged or have properties.`);
			if (s.topTags.length) {
				const list = el.createDiv("vw-tags");
				const max = s.topTags[0].count;
				for (const t of s.topTags.slice(0, 3)) {
					const row = list.createDiv("vw-tag-row");
					row.createDiv({ cls: "vw-tag-name", text: "#" + t.tag.replace(/^#/, "") });
					row.createDiv("vw-tag-track").createDiv("vw-tag-fill").style.width = `${Math.max(4, (t.count / max) * 100)}%`;
					row.createDiv({ cls: "vw-tag-count", text: fmt(t.count) });
				}
			}
		});
	}

	private connect(el: HTMLElement, s: WrappedStats) {
		this.stageSlide(el, s, "connect", (el) => {
			this.big(el, s.linksMade, plural(s.linksMade, "link made", "links made"));
			const pct = Math.round((s.connected / s.notesCreated) * 100);
			this.sub(el, `${pct}% of your new notes link to, or are linked from, another note.`);
			if (s.topLinked) {
				const box = el.createDiv("vw-feature");
				box.createDiv({ cls: "vw-feature-label", text: "Your most-linked note this year" });
				this.noteLink(box.createDiv("vw-feature-title"), s.topLinked.title, s.topLinked.path);
				box.createDiv({ cls: "vw-feature-sub", text: `Linked from ${fmt(s.topLinked.count)} new notes` });
			}
		});
	}

	private cultivate(el: HTMLElement, s: WrappedStats) {
		this.stageSlide(el, s, "cultivate", (el) => {
			const total = s.olderRevisited + s.grownNew;
			this.big(el, total, plural(total, "idea you kept growing", "ideas you kept growing"));
			this.sub(
				el,
				`${fmt(s.olderRevisited)} older ${plural(s.olderRevisited, "note", "notes")} you came back to, and ${fmt(s.grownNew)} new ${plural(s.grownNew, "note", "notes")} you were still adding to a week or more later.`,
			);
			if (s.oldestRevisited) {
				const box = el.createDiv("vw-feature");
				box.createDiv({ cls: "vw-feature-label", text: "The oldest idea you went back to" });
				this.noteLink(box.createDiv("vw-feature-title"), s.oldestRevisited.title, s.oldestRevisited.path);
				box.createDiv({ cls: "vw-feature-sub", text: `First written in ${s.oldestRevisited.year}` });
			}
		});
	}

	private create(el: HTMLElement, s: WrappedStats) {
		this.stageSlide(el, s, "create", (el) => {
			this.big(el, s.pieces, plural(s.pieces, "substantial piece", "substantial pieces"));
			const pub = s.published ? `, including ${fmt(s.published)} marked published or done` : "";
			this.sub(el, `Notes of ${fmt(BENCHMARKS.pieceWords)}+ words that you wrote or worked on this year${pub}.`);
			this.sub(el, `In all, you wrote ${fmt(s.wordsWritten)} words in new notes. ${wordsComparison(s.wordsWritten)}`);
			if (s.biggestPiece) {
				const line = this.sub(el);
				line.appendText("Your biggest piece: ");
				this.noteLink(line, s.biggestPiece.title, s.biggestPiece.path);
				line.appendText(`, at ${fmt(s.biggestPiece.words)} words.`);
			}
		});
	}

	private rhythm(el: HTMLElement, s: WrappedStats) {
		this.label(el, "Your rhythm");
		this.heatmap(el, s);
		const grid = el.createDiv("vw-stat-grid");
		this.stat(grid, s.activeDays, plural(s.activeDays, "day with new notes", "days with new notes"));
		this.stat(grid, s.longestStreak?.days ?? 0, "day best streak");
		if (s.dailyNotes > 0) this.stat(grid, s.dailyNotes, plural(s.dailyNotes, "daily note", "daily notes"));
		if (s.favoriteWeekday) this.sub(el, `${weekdayName(s.favoriteWeekday.weekday)}s were your busiest day of the week.`);
		if (s.longestStreak && s.longestStreak.days > 1) {
			this.sub(el, `Your best streak ran from ${niceDate(s.longestStreak.start)} to ${niceDate(s.longestStreak.end)}.`);
		}
		if (s.busiestDay && s.busiestDay.count > 1) {
			this.sub(el, `Your biggest day was ${niceDate(s.busiestDay.date)}, with ${fmt(s.busiestDay.count)} new notes.`);
		}
	}

	private heatmap(el: HTMLElement, s: WrappedStats) {
		const start = moment({ year: s.year, month: 0, day: 1 });
		const days = start.isLeapYear() ? 366 : 365;
		const offset = start.day();
		const cols = Math.ceil((offset + days) / 7);
		const map = el.createDiv("vw-heat");
		map.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
		const max = Math.max(1, ...Object.values(s.perDay));
		const d = start.clone();
		for (let i = 0; i < days; i++) {
			const key = d.format("YYYY-MM-DD");
			const count = s.perDay[key] ?? 0;
			const level = count === 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
			const cell = map.createDiv({ cls: `vw-cell l${level}` });
			cell.style.gridColumn = String(Math.floor((offset + i) / 7) + 1);
			cell.style.gridRow = String(((offset + i) % 7) + 1);
			d.add(1, "day");
		}
	}

	private flywheel(el: HTMLElement, s: WrappedStats) {
		const f = s.flywheel;
		this.label(el, "Your Creativity Flywheel");
		const list = el.createDiv("vw-wheel-bars");
		for (const id of STAGE_ORDER) {
			const isBottleneck = !f.isProlific && f.archetype.stage === id;
			const row = list.createDiv({ cls: isBottleneck ? "vw-wheel-row is-bottleneck" : "vw-wheel-row" });
			const name = row.createDiv("vw-wheel-name");
			setIcon(name.createSpan("vw-wheel-icon"), STAGES[id].icon);
			name.createSpan({ text: STAGES[id].label });
			row.createDiv("vw-tag-track").createDiv("vw-tag-fill").style.width = `${Math.max(3, f.scores[id])}%`;
			row.createDiv({ cls: "vw-tag-count", text: String(f.scores[id]) });
		}
		el.createDiv({ cls: "vw-type-label", text: f.archetype.id === "starting" ? "Your flywheel" : "Your vault says you're" });
		el.createDiv({ cls: "vw-title vw-gradient", text: f.archetype.name });
		el.createDiv({ cls: "vw-tagline", text: f.archetype.tagline });
		this.sub(el, f.archetype.summary);
	}

	private nextTurn(el: HTMLElement, s: WrappedStats) {
		const f = s.flywheel;
		this.label(el, "Your next turn of the wheel");
		const focus = f.archetype.stage ?? (f.archetype.id === "starting" ? "capture" : f.bottleneck);
		const head = el.createDiv("vw-stage-head");
		setIcon(head.createSpan("vw-stage-icon"), STAGES[focus].icon);
		head.createSpan({ cls: "vw-next-stage", text: f.isProlific ? "Keep it spinning" : `Focus on ${STAGES[focus].label}` });
		this.sub(el, f.archetype.fix).addClass("vw-fix");
		const strong = STAGES[f.strongest].label;
		if (f.archetype.id !== "starting" && f.strongest !== focus) {
			this.sub(el, `Your strongest stage this year was ${strong}. Lean on it.`);
		}
		const cta = el.createEl("a", { cls: "vw-btn is-primary vw-cta", text: "Take the full Flywheel Diagnostic", href: DIAGNOSTIC_URL });
		cta.setAttr("target", "_blank");
		el.createDiv({ cls: "vw-footnote", text: "This is based on what your vault did. The free 3-minute diagnostic asks about the parts a vault can't see, like what you ship." });
	}

	private share(el: HTMLElement, s: WrappedStats) {
		this.label(el, "Share your year");
		const preview = el.createEl("img", { cls: "vw-card", attr: { alt: `Vault Wrapped card for ${s.year}` } });
		const refresh = () => {
			preview.src = renderCard(s, { showTitles: this.showTitles }).toDataURL("image/png");
		};
		refresh();

		if (s.topLinked) {
			const toggle = el.createEl("label", { cls: "vw-toggle" });
			const box = toggle.createEl("input", { type: "checkbox" });
			box.checked = this.showTitles;
			toggle.appendText(" Show my most-linked note's title");
			box.addEventListener("change", () => {
				this.showTitles = box.checked;
				refresh();
			});
		}

		const actions = el.createDiv("vw-actions");
		const save = actions.createEl("button", { cls: "vw-btn is-primary", text: "Save image" });
		save.addEventListener("click", () => void this.saveImage(s));
		const copy = actions.createEl("button", { cls: "vw-btn", text: "Copy image" });
		copy.addEventListener("click", () => void this.copyImage(s));

		for (const b of s.skippedBulk) {
			el.createDiv({
				cls: "vw-footnote",
				text: `Skipped ${fmt(b.count)} notes dated ${niceDate(b.date)}. They look like an import or a sync rather than new notes.`,
			});
		}
		const credit = el.createDiv({ cls: "vw-footnote" });
		credit.appendText("Vault Wrapped is a gift from ");
		credit.createEl("a", { text: "Practical PKM", href: "https://practicalpkm.com" });
		credit.appendText(".");
	}

	private async imageBlob(s: WrappedStats): Promise<Blob> {
		return canvasToBlob(renderCard(s, { showTitles: this.showTitles }));
	}

	private async saveImage(s: WrappedStats) {
		try {
			const buf = await (await this.imageBlob(s)).arrayBuffer();
			const path = await this.app.fileManager.getAvailablePathForAttachment(`Vault Wrapped ${s.year}.png`, "");
			const file = await this.app.vault.createBinary(path, buf);
			new Notice(`Saved to ${file.path}`);
		} catch (e) {
			console.error("Vault Wrapped: save failed", e);
			new Notice("Couldn't save the image.");
		}
	}

	private async copyImage(s: WrappedStats) {
		try {
			const blob = await this.imageBlob(s);
			await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
			new Notice("Image copied");
		} catch (e) {
			console.error("Vault Wrapped: copy failed", e);
			new Notice("Couldn't copy the image here. Use Save image instead.");
		}
	}
}
