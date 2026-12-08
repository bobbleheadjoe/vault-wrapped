// Opens the modal at four window sizes and checks that no slide needs scrolling and that text is never shrunk.
// A short, wide window (1204 x 642 is a small screencast window) should get the wide layout; a tall one shouldn't.
const r = window.require('@electron/remote').getCurrentWindow();
const plugin = app.plugins.plugins['vault-wrapped'];
plugin.modal?.close();
await new Promise((res) => setTimeout(res, 400));
const out = [];
for (const [w, h] of [[1204, 642], [1180, 980], [1000, 560], [1440, 800]]) {
  r.setSize(w, h);
  await new Promise((res) => setTimeout(res, 500));
  const m = plugin.openWrapped(2026);
  for (let i = 0; i < 100 && !m.stats; i++) await new Promise((res) => setTimeout(res, 100));
  const modal = m.modalEl.getBoundingClientRect();
  const row = { window: [window.innerWidth, window.innerHeight], wide: m.modalEl.classList.contains('is-wide'), modal: [Math.round(modal.width), Math.round(modal.height)], insideWindow: modal.top >= 0 && modal.bottom <= window.innerHeight, zoom: getComputedStyle(m.modalEl).zoom, needsScroll: [], spare: {} };
  for (const s of m.slides) {
    m.showSlide(s.id);
    await new Promise((res) => setTimeout(res, 150));
    const body = m.contentEl.querySelector('.vw-body');
    let bottom = 0; const b0 = body.getBoundingClientRect();
    for (const el of body.querySelectorAll('*')) { const b = el.getBoundingClientRect(); if (b.height) bottom = Math.max(bottom, b.bottom); }
    if (body.scrollHeight > body.clientHeight + 1 || bottom > b0.bottom + 0.5) row.needsScroll.push(s.id);
    row.spare[s.id] = Math.round(body.clientHeight - body.scrollHeight + (b0.bottom - parseFloat(getComputedStyle(body).paddingBottom) - bottom));
  }
  m.showSlide('words');
  await new Promise((res) => setTimeout(res, 100));
  row.textSizes = { label: getComputedStyle(m.contentEl.querySelector('.vw-label')).fontSize, sub: getComputedStyle(m.contentEl.querySelector('.vw-sub')).fontSize };
  out.push(row);
  m.close();
  await new Promise((res) => setTimeout(res, 400));
}
return out;
