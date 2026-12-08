// Opens the modal at three window sizes and checks every slide's content sits inside the modal and the window.
// At 1204 x 642 (a small screencast window) and 900 x 520 the modal should be scaled; at 1180 x 980 it shouldn't be.
const r = window.require('@electron/remote').getCurrentWindow();
const plugin = app.plugins.plugins['vault-wrapped'];
plugin.modal?.close();
await new Promise((res) => setTimeout(res, 400));
const out = [];
for (const [w, h] of [[1204, 642], [1180, 980], [900, 520]]) {
  r.setSize(w, h);
  await new Promise((res) => setTimeout(res, 500));
  const m = plugin.openWrapped(2026);
  for (let i = 0; i < 100 && !m.stats; i++) await new Promise((res) => setTimeout(res, 100));
  const row = { window: [window.innerWidth, window.innerHeight], zoom: getComputedStyle(m.modalEl).zoom, scaled: m.modalEl.classList.contains('is-scaled'), cutOff: [] };
  for (const s of m.slides) {
    m.showSlide(s.id);
    await new Promise((res) => setTimeout(res, 120));
    const modal = m.modalEl.getBoundingClientRect();
    let top = Infinity, bottom = 0;
    for (const el of m.contentEl.querySelector('.vw-slide').children) { const b = el.getBoundingClientRect(); if (b.height) { top = Math.min(top, b.top); bottom = Math.max(bottom, b.bottom); } }
    const fits = bottom <= modal.bottom + 0.5 && top >= modal.top - 0.5 && modal.bottom <= window.innerHeight && modal.top >= 0;
    if (!fits) row.cutOff.push(s.id);
    if (s.id === 'share') row.modal = [Math.round(modal.width), Math.round(modal.height)];
  }
  out.push(row);
  m.close();
  await new Promise((res) => setTimeout(res, 400));
}
return out;
