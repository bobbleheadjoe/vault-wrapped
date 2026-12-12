const m = app.plugins.plugins['vault-wrapped'].modal;
m.showSlide('intro');
const sel = document.querySelector('.vault-wrapped-modal select.vw-year');
sel.value = '2025'; sel.dispatchEvent(new Event('change'));
for (let i = 0; i < 50 && (!m.stats || m.stats.year !== 2025); i++) await new Promise((r) => setTimeout(r, 200));
return { year: m.stats.year, notes: m.stats.notesCreated, words: m.stats.wordsWritten, slides: m.slides.map((s) => s.id), personality: m.stats.personality.name, milestone: m.stats.milestone, wordOfYear: m.stats.wordOfYear };
