// Reload the plugin, then time opening it and record main-thread freezes.
app.plugins.plugins['vault-wrapped']?.modal?.close();
await app.plugins.disablePlugin('vault-wrapped');
await app.plugins.enablePlugin('vault-wrapped');
const longTasks = [];
const obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) longTasks.push(Math.round(e.duration)); });
obs.observe({ entryTypes: ['longtask'] });
const t0 = performance.now();
const m = app.plugins.plugins['vault-wrapped'].openWrapped(2026);
const syncOpen = performance.now() - t0;
let firstText = null;
for (let i = 0; i < 2400 && !m.stats; i++) {
  if (!firstText) { const t = document.querySelector('.vault-wrapped-modal .vw-sub')?.textContent; if (t) firstText = { t, at: Math.round(performance.now() - t0) }; }
  await new Promise((r) => setTimeout(r, 25));
}
const total = performance.now() - t0;
await new Promise((r) => setTimeout(r, 300));
obs.disconnect();
const out = { syncOpenMs: Math.round(syncOpen), totalMs: Math.round(total), longestFreezeMs: Math.max(0, ...longTasks), freezesOver200ms: longTasks.filter((d) => d > 200).length, top: longTasks.sort((a, b) => b - a).slice(0, 6), firstProgress: firstText, notesCreated: m.stats?.notesCreated, slides: m.slides.length };
m.close();
return out;
