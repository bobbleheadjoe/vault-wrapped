// node slides.mjs <port> <outdir> id1 id2 ... : screenshot the Practical PKM Wrapped modal on each slide
import fs from "node:fs";
const [port, outdir, ...ids] = process.argv.slice(2);
fs.mkdirSync(outdir, { recursive: true });
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = targets.find((t) => t.type === "page" && t.url.includes("index.html")) ?? targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const call = (method, params) => new Promise((res) => {
  const my = ++id;
  const h = (e) => { const m = JSON.parse(e.data); if (m.id === my) { ws.removeEventListener("message", h); res(m.result); } };
  ws.addEventListener("message", h);
  ws.send(JSON.stringify({ id: my, method, params }));
});
const ev = async (expr) => (await call("Runtime.evaluate", { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true })).result.value;
await ev(`const w = window.require('@electron/remote').getCurrentWindow(); w.setSize(1180, 980); w.setOpacity(0.01); return 1;`);
await new Promise((r) => setTimeout(r, 600));
for (const sid of ids) {
  const ok = await ev(`return app.plugins.plugins['vault-wrapped'].modal?.showSlide('${sid}') ?? false;`);
  await new Promise((r) => setTimeout(r, 1400));
  const rect = await ev(`const r = document.querySelector('.vault-wrapped-modal').getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height};`);
  const shot = await call("Page.captureScreenshot", { format: "png", clip: { ...rect, scale: 1 } });
  fs.writeFileSync(`${outdir}/${sid}.png`, Buffer.from(shot.data, "base64"));
  console.log(sid, ok, JSON.stringify(rect));
}
await ev(`window.require('@electron/remote').getCurrentWindow().setOpacity(0); return 1;`);
ws.close();
