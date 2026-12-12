// node unit.mjs : checks the playful stats (src/fun.ts) on their own, without Obsidian.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const esbuild = createRequire(import.meta.url)("esbuild");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vw-unit-"));
const out = path.join(dir, "fun.mjs");
await esbuild.build({ entryPoints: [path.join(here, "../src/fun.ts")], bundle: true, format: "esm", target: "es2022", outfile: out, logLevel: "silent" });
const { bookBeaten, readingTime, wordOfYear, MILESTONES } = await import(pathToFileURL(out).href);
fs.rmSync(dir, { recursive: true, force: true });

let n = 0;
const eq = (got, want, what) => { assert.deepEqual(got, want, what); n++; };

// A named book
eq(bookBeaten(0), null, "no words, no book");
eq(bookBeaten(30_999), null, "just under the shortest book");
eq(bookBeaten(31_000), "Animal Farm");
eq(bookBeaten(97_999), "the first Harry Potter book");
eq(bookBeaten(103_000), "The Hobbit");
eq(bookBeaten(600_000), "War and Peace");
eq(bookBeaten(2_000_000), "all seven Harry Potter books put together");

// Reading time at 238 words a minute
eq(readingTime(0), null);
eq(readingTime(100), null, "under a minute");
eq(readingTime(238), "about 1 minute");
eq(readingTime(5_000), "about 21 minutes");
eq(readingTime(14_280), "about 1 hour");
eq(readingTime(14_518), "about 1 hour 1 minute");
eq(readingTime(103_292), "about 7 hours 14 minutes");
eq(readingTime(142_800), "about 10 hours");
eq(readingTime(1_000_000), "about 70 hours");

// Word of the year
eq(wordOfYear([]), null);
eq(wordOfYear(["Alpha one", "Alpha two"]), null, "two titles isn't enough");
eq(wordOfYear(["AI is ok", "AI ok", "AI ok"]), null, "words under three letters don't count");
eq(wordOfYear(["Garden garden garden", "garden", "Garden plan"]), { word: "Garden", count: 3, runnersUp: [] }, "once per title, most common spelling");
eq(
	wordOfYear(["Sermon notes 1", "Sermons on grace", "Sermon prep", "Grace and truth", "The Grace note"]),
	{ word: "Grace", count: 3, runnersUp: [{ word: "Sermon", count: 3 }] },
	"plural joins its singular; a tie goes to the first alphabetically; filler words are skipped",
);
eq(wordOfYear(["2026-03-01 March review", "March review", "Review of the week"])?.word, "review", "months and dates are skipped");
eq(wordOfYear(["Mike’s talk", "Mike's plan", "Mike workshop"]), { word: "Mike", count: 3, runnersUp: [] }, "possessives");
eq(wordOfYear(["Über Zürich", "Zürich Reise", "Zürich"])?.word, "Zürich", "accented letters");
eq(wordOfYear(["Books", "Books to read", "Books list"])?.word, "Books", "a plural with no singular stays as written");
eq(wordOfYear(["Team sync 1", "Team sync 2", "Team sync 3", "Loose 1", "Loose 2", "Loose 3", "Loose 4"]), { word: "Loose", count: 4, runnersUp: [{ word: "sync", count: 3 }, { word: "Team", count: 3 }] });

// Milestones are round and rising
eq(MILESTONES.every((m, i) => m % 50 === 0 && (i === 0 || m > MILESTONES[i - 1])), true);

console.log(`${n} checks passed`);
