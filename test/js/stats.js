const m = app.plugins.plugins['vault-wrapped'].openWrapped(2026);
for (let i = 0; i < 100 && !m.stats; i++) await new Promise((r) => setTimeout(r, 200));
const s = m.stats;
return { ...s, perDay: Object.keys(s.perDay).length, slides: m.slides.map((x) => x.id) };
