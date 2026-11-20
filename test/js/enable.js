for (let i = 0; i < 60 && !(window.app && app.workspace); i++) await new Promise((r) => setTimeout(r, 500));
await new Promise((r) => app.workspace.onLayoutReady(r));
if (!app.plugins.isEnabled()) await app.plugins.setEnable(true);
for (let i = 0; i < 60 && !app.plugins.plugins['vault-wrapped']; i++) await new Promise((r) => setTimeout(r, 500));
// let the metadata cache finish indexing
for (let i = 0; i < 60 && Object.keys(app.metadataCache.resolvedLinks).length < app.vault.getMarkdownFiles().length; i++) await new Promise((r) => setTimeout(r, 500));
return { vault: app.vault.getName(), version: window.require('electron').ipcRenderer.sendSync('version'), loaded: !!app.plugins.plugins['vault-wrapped'], notes: app.vault.getMarkdownFiles().length, daily: app.internalPlugins.getPluginById('daily-notes')?.enabled };
