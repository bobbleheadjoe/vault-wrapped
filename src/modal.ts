import { App, Modal, Notice } from "obsidian";
import { moment } from "./moment";
import type VaultWrappedPlugin from "../main";
import { VaultIndex, WrappedStats, availableYears, buildIndex, computeStats } from "./stats";
import { canvasToBlob, renderCard } from "./card";
import { fmt, fmtBytes, monthName, niceDate, plural, weekdayName, wordsComparison } from "./format";

interface Slide {
	id: string;
	variant: number;
	render: (el: HTMLElement, s: WrappedStats) => void;
}

/** The tall layout needs this much height to show its biggest slides (the share card, the vault totals). */
const TALL_MIN_HEIGHT = 730;
/** The wide layout needs at least this much width. */
const WIDE_MIN_WIDTH = 700;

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
	private swipeFrom: { x: number; y: number } | null = null;
	private swallowClickUntil = 0;
	private stage!: HTMLElement;
	private progress!: HTMLElement;
	private loadToken = 0;
	private fitWin: Window | null = null;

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

	/**
	 * A short, wide Obsidian window (a laptop, a screen recording) gets the wide layout: the same text sizes, with the
	 * big slides laid out sideways so nothing is cut off at the bottom. Text is never shrunk to fit.
	 */
	private fit = () => {
		const win = this.modalEl.win;
		const wide = win.innerHeight * 0.92 < TALL_MIN_HEIGHT && win.innerWidth * 0.94 >= WIDE_MIN_WIDTH;
		this.modalEl.toggleClass("is-wide", wide);
	};

	onOpen() {
		this.modalEl.addClass("vault-wrapped-modal");
		// On a phone Obsidian keeps the close button outside the window itself, so the rules for it hang off the container.
		this.containerEl.addClass("vault-wrapped-container");
		this.fit();
		this.fitWin = this.modalEl.win;
		this.fitWin.addEventListener("resize", this.fit);
		const { contentEl } = this;
		contentEl.empty();
		this.progress = contentEl.createDiv("vw-progress");
		this.stage = contentEl.createDiv("vw-stage");
		contentEl.addEventListener("click", (e) => this.onClick(e));
		// On a phone or tablet, swiping left or right turns the page too (a tap still works).
		contentEl.addEventListener("touchstart", (e) => this.onTouchStart(e), { passive: true });
		contentEl.addEventListener("touchend", (e) => this.onTouchEnd(e));
		this.scope.register([], "ArrowRight", () => {
			this.go(1);
			return false;
		});
		this.scope.register([], "ArrowLeft", () => {
			this.go(-1);
			return false;
		});

		void this.load();
	}

	onClose() {
		this.fitWin?.removeEventListener("resize", this.fit);
		this.fitWin = null;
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
		const loadingBody = loading.createDiv("vw-body");
		loadingBody.createDiv({ cls: "vw-label", text: "Practical PKM Wrapped" });
		loadingBody.createDiv({ cls: "vw-title", text: `Unwrapping ${this.year}…` });
		const status = loadingBody.createDiv({ cls: "vw-sub" });

		try {
			// Let the loading screen paint before the heavy lifting starts.
			await new Promise((r) => window.requestAnimationFrame(() => window.setTimeout(r, 0)));
			if (!this.index) {
				this.index = await buildIndex(this.app, this.plugin.settings, (done, total) => {
					if (token === this.loadToken && total > 2000) status.setText(`Scanning ${fmt(done)} of ${fmt(total)} notes`);
				});
				if (token !== this.loadToken) return;
				this.years = availableYears(this.index);
				if (this.years.length && !this.years.includes(this.year)) {
					this.year = this.years[0];
					loading.querySelector(".vw-title")?.setText(`Unwrapping ${this.year}…`);
				}
			}
			const stats = await computeStats(this.app, this.index, this.year, this.wordCache, (done, total) => {
				if (token === this.loadToken && total > 200) status.setText(`Reading ${fmt(done)} of ${fmt(total)} notes`);
			});
			if (token !== this.loadToken) return;
			this.stats = stats;
			this.slides = this.buildSlides(stats);
			this.show(0);
		} catch (e) {
			console.error("Practical PKM Wrapped: couldn't build your year", e);
			if (token !== this.loadToken) return;
			loading.querySelector(".vw-title")?.setText("Something went wrong");
			status.setText("Practical PKM Wrapped couldn't finish reading your vault. Close this and try again. If it keeps happening, the developer console (Cmd+Option+I) has the details.");
		}
	}

	private onTouchStart(e: TouchEvent) {
		const t = e.touches.length === 1 ? e.touches[0] : null;
		this.swipeFrom = t ? { x: t.clientX, y: t.clientY } : null;
	}

	/** A sideways swipe of at least 48px that is clearly more sideways than up-and-down turns the page. */
	private onTouchEnd(e: TouchEvent) {
		const from = this.swipeFrom;
		this.swipeFrom = null;
		const t = e.changedTouches[0];
		if (!from || !t || !this.slides.length) return;
		const dx = t.clientX - from.x;
		const dy = t.clientY - from.y;
		if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		// The browser sends a click after the finger lifts; that click must not turn a second page.
		this.swallowClickUntil = Date.now() + 500;
		this.go(dx < 0 ? 1 : -1);
	}

	private onClick(e: MouseEvent) {
		if (Date.now() < this.swallowClickUntil) return;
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
		// The slide holds the background; the body holds the content and scrolls if a window is too small even for that.
		const el = this.stage.createDiv({ cls: `vw-slide vw-v${slide.variant} vw-${slide.id}` });
		slide.render(el.createDiv("vw-body"), stats);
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
		slides.push({ id: "notes", variant: 1, render: (el) => this.notes(el, s) });
		if (s.wordsWritten > 0) slides.push({ id: "words", variant: 2, render: (el) => this.words(el, s) });
		slides.push({ id: "rhythm", variant: 3, render: (el) => this.rhythm(el, s) });
		if (s.linksMade > 0) slides.push({ id: "links", variant: 1, render: (el) => this.links(el, s) });
		if (s.topTags.length) slides.push({ id: "tags", variant: 2, render: (el) => this.tags(el, s) });
		if (s.wordOfYear) slides.push({ id: "word", variant: 1, render: (el) => this.word(el, s) });
		slides.push({ id: "firsts", variant: 3, render: (el) => this.firsts(el, s) });
		slides.push({ id: "numbers", variant: 2, render: (el) => this.numbers(el, s) });
		slides.push({ id: "personality", variant: 0, render: (el) => this.personality(el, s) });
		slides.push({ id: "share", variant: 4, render: (el) => this.share(el, s) });
		return slides;
	}

	private intro(el: HTMLElement, s: WrappedStats) {
		this.label(el, "Practical PKM Wrapped");
		el.createDiv({ cls: "vw-title", text: `Your ${s.year} in Obsidian` });
		this.sub(el, `A look back at ${s.vaultName}.`);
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

	private notes(el: HTMLElement, s: WrappedStats) {
		this.label(el, "This year you created");
		this.big(el, s.notesCreated, plural(s.notesCreated, "new note", "new notes"));
		if (s.totalNotes > s.notesCreated) {
			const pct = Math.max(1, Math.round((s.notesCreated / s.totalNotes) * 100));
			this.sub(el, `That's ${pct}% of everything in your vault.`);
		} else {
			this.sub(el, "Your whole vault started this year.");
		}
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
			this.sub(
				el,
				`Your busiest month was ${monthName(s.busiestMonth.month)}, with ${fmt(s.busiestMonth.count)} new ${plural(s.busiestMonth.count, "note", "notes")}.`,
			);
		}
	}

	private words(el: HTMLElement, s: WrappedStats) {
		this.label(el, "You wrote");
		this.big(el, s.wordsWritten, "words in new notes");
		this.sub(el, wordsComparison(s.wordsWritten));
		if (s.longestNote) {
			const line = this.sub(el);
			line.appendText("Your longest note was ");
			this.noteLink(line, s.longestNote.title, s.longestNote.path);
			line.appendText(`, at ${fmt(s.longestNote.words)} words.`);
		}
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
	}

	private heatmap(el: HTMLElement, s: WrappedStats) {
		// A phone is tall and narrow, so the year is drawn as twelve small month calendars instead of one long strip.
		if (this.modalEl.doc.body.hasClass("is-phone")) {
			this.heatmapMonths(el, s);
			return;
		}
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

	/** The phone layout of the heatmap: four months across, three down, each a little calendar (Sunday first). */
	private heatmapMonths(el: HTMLElement, s: WrappedStats) {
		const max = Math.max(1, ...Object.values(s.perDay));
		const wrap = el.createDiv("vw-heat-months");
		for (let m = 0; m < 12; m++) {
			const first = moment({ year: s.year, month: m, day: 1 });
			const month = wrap.createDiv("vw-month");
			month.createDiv({ cls: "vw-month-name", text: first.format("MMM") });
			const grid = month.createDiv("vw-month-grid");
			const d = first.clone();
			const days = first.daysInMonth();
			for (let i = 0; i < days; i++) {
				const count = s.perDay[d.format("YYYY-MM-DD")] ?? 0;
				const level = count === 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
				const cell = grid.createDiv({ cls: `vw-cell l${level}` });
				if (i === 0) cell.style.gridColumnStart = String(first.day() + 1);
				d.add(1, "day");
			}
		}
	}

	private links(el: HTMLElement, s: WrappedStats) {
		this.label(el, "You connected ideas");
		this.big(el, s.linksMade, plural(s.linksMade, "link made", "links made"));
		this.sub(el, `That's ${(s.linksMade / s.notesCreated).toFixed(1)} links per new note.`);
		if (s.topLinked) {
			const box = el.createDiv("vw-feature");
			box.createDiv({ cls: "vw-feature-label", text: "Your most-linked note this year" });
			this.noteLink(box.createDiv("vw-feature-title"), s.topLinked.title, s.topLinked.path);
			box.createDiv({ cls: "vw-feature-sub", text: `Linked from ${fmt(s.topLinked.count)} new notes` });
		}
	}

	private tags(el: HTMLElement, s: WrappedStats) {
		const cols = el.createDiv("vw-tag-cols");
		const list = (title: string, tags: { tag: string; count: number }[], note?: string) => {
			const col = cols.createDiv("vw-tag-col");
			this.label(col, title);
			const rows = col.createDiv("vw-tags");
			const max = tags[0]?.count ?? 1;
			for (const t of tags) {
				const row = rows.createDiv("vw-tag-row");
				row.createDiv({ cls: "vw-tag-name", text: "#" + t.tag.replace(/^#/, "") });
				row.createDiv("vw-tag-track").createDiv("vw-tag-fill").style.width = `${Math.max(4, (t.count / max) * 100)}%`;
				row.createDiv({ cls: "vw-tag-count", text: fmt(t.count) });
			}
			if (note) this.sub(col, note);
		};
		list("Your top tags", s.topTags);
		if (s.topNewTags.length) {
			list("Your top new tags", s.topNewTags, `You started using ${fmt(s.newTags)} new ${plural(s.newTags, "tag", "tags")} this year.`);
		}
	}

	private word(el: HTMLElement, s: WrappedStats) {
		const w = s.wordOfYear;
		if (!w) return;
		this.label(el, "Your word of the year");
		// Shown the way it was most often written; a word only ever written in lowercase gets a capital.
		const shown = (word: string) => (word === word.toLowerCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word);
		el.createDiv({ cls: "vw-title vw-gradient vw-word-title", text: shown(w.word) });
		this.sub(el, `It showed up in the titles of ${fmt(w.count)} new notes.`);
		if (w.runnersUp.length) this.sub(el, `Close behind: ${w.runnersUp.map((r) => shown(r.word)).join(", ")}.`);
	}

	private firsts(el: HTMLElement, s: WrappedStats) {
		this.label(el, "Firsts and bests");
		const list = el.createDiv("vw-rows");
		const row = (label: string) => {
			const r = list.createDiv("vw-row");
			r.createDiv({ cls: "vw-row-label", text: label });
			return r.createDiv("vw-row-value");
		};
		if (s.firstNote) {
			const v = row("First note of the year");
			v.appendText(`${niceDate(s.firstNote.date)}: `);
			this.noteLink(v, s.firstNote.title, s.firstNote.path);
		}
		if (s.milestone) {
			const v = row(`Your ${fmt(s.milestone.n)}th note`);
			v.appendText(`${niceDate(s.milestone.date)}: `);
			this.noteLink(v, s.milestone.title, s.milestone.path);
		}
		if (s.busiestDay) {
			row("Biggest day").setText(
				`${niceDate(s.busiestDay.date)}, with ${fmt(s.busiestDay.count)} new ${plural(s.busiestDay.count, "note", "notes")}`,
			);
		}
		if (s.oldestRevisited) {
			const v = row("Oldest note you came back to");
			this.noteLink(v, s.oldestRevisited.title, s.oldestRevisited.path);
			v.appendText(`, from ${s.oldestRevisited.year}`);
		}
		const extras: string[] = [];
		if (s.canvases) extras.push(`${fmt(s.canvases)} ${plural(s.canvases, "canvas", "canvases")}`);
		if (s.bases) extras.push(`${fmt(s.bases)} ${plural(s.bases, "base", "bases")}`);
		if (s.attachments) extras.push(`${fmt(s.attachments)} ${plural(s.attachments, "file", "files")}`);
		if (extras.length) row("Beyond notes").setText(`You also added ${extras.join(", ")}`);
	}

	/** All-time totals for the whole vault, as it is today. */
	private numbers(el: HTMLElement, s: WrappedStats) {
		const v = s.vault;
		this.label(el, "Your vault by the numbers");
		el.createDiv({ cls: "vw-numbers-note", text: "All time, as of today" });
		const tiles = el.createDiv("vw-tiles");
		const tile = (value: number, one: string, many: string) => {
			const t = tiles.createDiv("vw-tile");
			t.createDiv({ cls: "vw-stat-value", text: "0", attr: { "data-count": String(value) } });
			t.createDiv({ cls: "vw-stat-label", text: plural(value, one, many) });
		};
		tile(v.notes, "note", "notes");
		tile(v.folders, "folder", "folders");
		tile(v.links, "link", "links");
		tile(v.tags, "tag", "tags");
		tile(v.files, "image or file", "images and files");
		tile(v.communityPlugins, "community plugin", "community plugins");
		if (v.canvases) tile(v.canvases, "canvas", "canvases");
		if (v.bases) tile(v.bases, "base", "bases");

		if (v.since) {
			const since = moment(v.since, "YYYY-MM-DD");
			const years = moment().diff(since, "years");
			const age = years >= 1 ? ` That's ${years} ${plural(years, "year", "years")} of notes.` : "";
			this.sub(el, `Your vault goes back to ${since.format("MMMM YYYY")}.${age}`);
		}
		if (v.unwritten > 0) {
			this.sub(el, `${fmt(v.unwritten)} ${plural(v.unwritten, "link points to a note", "links point to notes")} you haven't written yet.`);
		}
		const theme = v.theme ? `the ${v.theme} theme` : "the default theme";
		const snippets = v.snippets ? ` and ${fmt(v.snippets)} CSS ${plural(v.snippets, "snippet", "snippets")}` : "";
		this.sub(el, `You run ${theme}${snippets}, with ${fmt(v.corePlugins)} core plugins switched on. All of it fits in ${fmtBytes(v.sizeBytes)}.`);
	}

	private personality(el: HTMLElement, s: WrappedStats) {
		this.label(el, "Your note-taking personality");
		el.createDiv({ cls: "vw-title vw-gradient", text: s.personality.name });
		this.sub(el, s.personality.line);
	}

	private share(el: HTMLElement, s: WrappedStats) {
		// The card, then everything else in one group, so the wide layout can put them side by side.
		// The heading is written twice and CSS shows one: above the card in the tall layout, beside it in the wide one.
		this.label(el, "Share your year");
		const preview = el.createEl("img", { cls: "vw-card", attr: { alt: `Practical PKM Wrapped card for ${s.year}` } });
		const side = el.createDiv("vw-share-side");
		this.label(side, "Share your year");
		const refresh = () => {
			preview.src = renderCard(s, { showTitles: this.showTitles }).toDataURL("image/png");
		};
		refresh();

		if (s.topLinked) {
			const toggle = side.createEl("label", { cls: "vw-toggle" });
			const box = toggle.createEl("input", { type: "checkbox" });
			box.checked = this.showTitles;
			toggle.appendText(" Show my most-linked note's title");
			box.addEventListener("change", () => {
				this.showTitles = box.checked;
				refresh();
			});
		}

		const actions = side.createDiv("vw-actions");
		const save = actions.createEl("button", { cls: "vw-btn is-primary", text: "Save image" });
		save.addEventListener("click", () => void this.saveImage(s));
		const copy = actions.createEl("button", { cls: "vw-btn", text: "Copy image" });
		copy.addEventListener("click", () => void this.copyImage(s));

		if (s.skippedBulk.length === 1) {
			const b = s.skippedBulk[0];
			side.createDiv({
				cls: "vw-footnote",
				text: `Skipped ${fmt(b.count)} notes dated ${niceDate(b.date)}. They look like an import or a sync rather than new notes.`,
			});
		} else if (s.skippedBulk.length > 1) {
			const total = s.skippedBulk.reduce((sum, b) => sum + b.count, 0);
			side.createDiv({
				cls: "vw-footnote",
				text: `Skipped ${fmt(total)} notes from ${fmt(s.skippedBulk.length)} days that look like imports or syncs rather than new notes.`,
			});
		}
		const credit = side.createDiv({ cls: "vw-footnote" });
		credit.appendText("A gift from ");
		credit.createEl("a", { text: "Practical PKM", href: "https://practicalpkm.com" });
		credit.appendText(".");
	}

	private async imageBlob(s: WrappedStats): Promise<Blob> {
		return canvasToBlob(renderCard(s, { showTitles: this.showTitles }));
	}

	private async saveImage(s: WrappedStats) {
		try {
			const buf = await (await this.imageBlob(s)).arrayBuffer();
			const path = await this.app.fileManager.getAvailablePathForAttachment(`Practical PKM Wrapped ${s.year}.png`, "");
			const file = await this.app.vault.createBinary(path, buf);
			new Notice(`Saved to ${file.path}`);
		} catch (e) {
			console.error("Practical PKM Wrapped: save failed", e);
			new Notice("Couldn't save the image.");
		}
	}

	private async copyImage(s: WrappedStats) {
		try {
			const blob = await this.imageBlob(s);
			await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
			new Notice("Image copied");
		} catch (e) {
			console.error("Practical PKM Wrapped: copy failed", e);
			new Notice("Couldn't copy the image here. Use Save image instead.");
		}
	}
}
