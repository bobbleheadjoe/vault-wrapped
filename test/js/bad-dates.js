// Run after adding the two notes from the README's "Bad file dates" section.
// "Seconds Stamp" has file times written in seconds (it should be read as 2025-06-15); "No Stamp" has no usable time.
const plugin = app.plugins.plugins['vault-wrapped'];
plugin.modal?.close();
for (let i = 0; i < 40 && !(app.vault.getAbstractFileByPath('Seconds Stamp.md') && app.vault.getAbstractFileByPath('No Stamp.md')); i++) await new Promise((r) => setTimeout(r, 250));
const m = plugin.openWrapped(2026);
for (let i = 0; i < 100 && !m.stats; i++) await new Promise((r) => setTimeout(r, 100));
const entry = m.index.notes.find((n) => n.file.path === 'Seconds Stamp.md');
const out = {
  secondsNote: entry ? { created: entry.created.format('YYYY-MM-DD'), source: entry.source } : null, // want 2025-06-15, file
  undated: m.index.undated.map((f) => f.path), // want ["No Stamp.md"]
  years: m.years, // want no 1970
  since: m.stats.vault.since, // want it unchanged
  totalNotes: m.stats.vault.notes, // want both notes counted
};
m.close();
return out;
