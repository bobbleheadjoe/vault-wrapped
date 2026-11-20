# Testing Vault Wrapped

These scripts run the plugin in a hidden, throwaway Obsidian instance against a synthetic vault whose 2026 stats are known in advance.

1. Build the plugin: `npm run build` in the project folder.
2. Make the test vault, which also writes `ground_truth.json` next to it:
   `python3 make_vault.py <scratch>/vaults/WrappedTest ~/Documents/Claude/vault-wrapped`
3. Make `<scratch>/userdata/`, copy the newest `~/Library/Application Support/obsidian/obsidian-*.asar` into it, and write `userdata/obsidian.json` as
   `{"vaults":{"a1b2c3d4e5f60719":{"path":"<scratch>/vaults/WrappedTest","ts":0,"open":true}}}`.
4. Launch hidden: `open -n -g -j -a /Applications/Obsidian.app --args --user-data-dir=<scratch>/userdata --remote-debugging-port=9381`
5. Run, in order:
   - `node cdp.mjs 9381 js/hide.js` (do this straight away)
   - `node cdp.mjs 9381 js/enable.js`
   - `node cdp.mjs 9381 js/stats.js > stats_out.json`, then `python3 compare.py <scratch>/vaults/ground_truth.json stats_out.json` (exits non-zero on any mismatch, including the five Flywheel scores and the archetype)
   - `node slides.mjs 9381 shots intro capture curate connect cultivate create rhythm flywheel next share`
   - `node cdp.mjs 9381 js/save.js` saves the card into the vault
   - `node cdp.mjs 9381 js/year2025.js` checks switching years
   - `node cdp.mjs 9381 js/reload.js` reloads the plugin after a rebuild (copy `main.js`, `manifest.json` and `styles.css` into the vault's `.obsidian/plugins/vault-wrapped/` first)
6. Quit: `node cdp.mjs 9381 js/quit.js`

Don't test "Copy image" in the harness: it writes to the Mac's real clipboard.
