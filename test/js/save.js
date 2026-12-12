const m = app.plugins.plugins['vault-wrapped'].modal;
m.showSlide('share');
const before = app.vault.getFiles().filter((f) => f.extension === 'png').length;
document.querySelector('.vault-wrapped-modal .vw-btn.is-primary').click();
for (let i = 0; i < 30 && app.vault.getFiles().filter((f) => f.extension === 'png').length === before; i++) await new Promise((r) => setTimeout(r, 200));
const f = app.vault.getFiles().find((f) => f.name.startsWith('Practical PKM Wrapped'));
const errors = [];
return { saved: f?.path, size: f?.stat.size, notices: Array.from(document.querySelectorAll('.notice')).map((n) => n.textContent) };
