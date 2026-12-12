# Testing Practical PKM Wrapped

These scripts run the plugin in a hidden, throwaway Obsidian instance against a synthetic vault whose 2026 stats are known in advance.

1. Build the plugin: `npm run build` in the project folder. Then run `node unit.mjs` here: it checks the named book, the reading time and the word of the year on their own, without Obsidian.
2. Make the test vault, which also writes `ground_truth.json` next to it:
   `python3 make_vault.py <scratch>/vaults/WrappedTest ~/Documents/Claude/vault-wrapped`
3. Make `<scratch>/userdata/`, copy the newest `~/Library/Application Support/obsidian/obsidian-*.asar` into it, and write `userdata/obsidian.json` as
   `{"vaults":{"a1b2c3d4e5f60719":{"path":"<scratch>/vaults/WrappedTest","ts":0,"open":true}}}`.
4. Launch hidden: `open -n -g -j -a /Applications/Obsidian.app --args --user-data-dir=<scratch>/userdata --remote-debugging-port=9381`
5. Run, in order:
   - `node cdp.mjs 9381 js/hide.js` (do this straight away)
   - `node cdp.mjs 9381 js/enable.js`
   - `node cdp.mjs 9381 js/stats.js > stats_out.json`, then `python3 compare.py <scratch>/vaults/ground_truth.json stats_out.json` (exits non-zero on any mismatch, including the personality, the word of the year, the milestone note and the all-time vault totals)
   - `node slides.mjs 9381 shots intro notes words rhythm links tags word firsts numbers personality share`
   - `node cdp.mjs 9381 js/save.js` saves the card into the vault
   - `node cdp.mjs 9381 js/year2025.js` checks switching years (its milestone should match `milestone2025` in `ground_truth.json`)
   - `node cdp.mjs 9381 js/fit.js` opens the modal at four window sizes. `needsScroll` should be empty every time, the two short windows should report `wide: true`, and the text sizes should stay 14px and 16px (text is never shrunk to fit: a scaled-down version was unreadable in a 1204 x 642 window). Then look at the slides at real size: run `slides.mjs` with the window set to 1204 x 642 and view the shots at half their pixel size.
   - `node cdp.mjs 9381 js/reload.js` reloads the plugin after a rebuild (copy `main.js`, `manifest.json` and `styles.css` into the vault's `.obsidian/plugins/vault-wrapped/` first)
6. Quit: `node cdp.mjs 9381 js/quit.js`

## Bad file dates

Some sync and copy tools write file times in seconds where milliseconds belong, which dates a note to January 1970 (ten notes in a real vault did this, and the share card said "Since January 1970"). To check that those are read correctly, add two notes to the test vault after the main run, then run `js/bad-dates.js`:

```
printf 'x\n' > "<vault>/Seconds Stamp.md" && TZ=UTC touch -t 197001210606.28 "<vault>/Seconds Stamp.md"
printf 'x\n' > "<vault>/No Stamp.md" && TZ=UTC touch -t 197001010000.05 "<vault>/No Stamp.md"
```

"Seconds Stamp" should come back as created 2025-06-15, "No Stamp" should be the only undated note, the years list should have no 1970, and `since` shouldn't move.

Don't test "Copy image" in the harness: it writes to the Mac's real clipboard.

## Speed on a big vault

Opening Practical PKM Wrapped must never freeze Obsidian. To check on a large vault, copy just the notes of a real vault into a scratch vault (`rsync -a --include='*/' --include='*.md' --exclude='*' --prune-empty-dirs --exclude='.obsidian/' <vault>/ <scratch>/vault/`), add the daily-notes and templates config plus the plugin, and launch it on another port. Then:

- `node cdp.mjs <port> js/wait.js` waits until Obsidian has indexed every note.
- `node cdp.mjs <port> js/perf.js` reloads the plugin, opens it, and reports how long it took and the longest freeze (long tasks). On a 51,673-note vault (2026-11-20): opening took 1 ms, the first progress text showed at about 30 ms, the longest freeze was 0–51 ms, and the whole run took about 0.8 s.
- `node prof.mjs <port>` CPU-profiles one open and lists self time by function. Build without minifying first so the names are readable: `npx esbuild main.ts --bundle --format=cjs --external:obsidian --external:electron --target=es2022 --outfile=<scratch>/vault/.obsidian/plugins/vault-wrapped/main.js`.

Delete the scratch copy afterwards, since it holds real notes.
