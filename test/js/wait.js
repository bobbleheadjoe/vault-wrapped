for (let i = 0; i < 60 && !(window.app && app.workspace); i++) await new Promise((r) => setTimeout(r, 500));
await new Promise((r) => app.workspace.onLayoutReady(r));
if (!app.plugins.isEnabled()) await app.plugins.setEnable(true);
const n = app.vault.getMarkdownFiles().length;
const t0 = Date.now();
for (let i = 0; i < 600; i++) {
  if (Object.keys(app.metadataCache.resolvedLinks).length >= n * 0.99 && app.plugins.plugins['vault-wrapped']) break;
  await new Promise((r) => setTimeout(r, 1000));
}
return { notes: n, resolved: Object.keys(app.metadataCache.resolvedLinks).length, waited: Date.now() - t0, plugin: !!app.plugins.plugins['vault-wrapped'] };
