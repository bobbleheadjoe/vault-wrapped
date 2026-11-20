app.plugins.plugins['vault-wrapped']?.modal?.close();
await app.plugins.disablePlugin('vault-wrapped');
await app.plugins.enablePlugin('vault-wrapped');
const m = app.plugins.plugins['vault-wrapped'].openWrapped(2026);
for (let i = 0; i < 100 && !m.stats; i++) await new Promise((r) => setTimeout(r, 200));
return { slides: m.slides.length, years: m.years };
