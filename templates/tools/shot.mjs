/**
 * 无头 Chrome 截图（CDP）。整个 skill 的验证闭环都靠它：
 * 每改一次镜头/光照，就在每个滚动断点截一张，肉眼比对，而不是靠猜。
 *
 * 前置：开一个可远程调试的 Chrome
 *   /Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
 *     --headless=new --remote-debugging-port=9222 --hide-scrollbars \
 *     --force-device-scale-factor=2 --window-size=1440,900 about:blank
 *
 * 用法：
 *   node tools/shot.mjs --url=file:///ABS/PATH/index.html --out=/tmp/s0.png --scroll=0
 *   node tools/shot.mjs --url=... --out=/tmp/s4.png --scroll=0.8 --width=390 --height=844
 *   node tools/shot.mjs --url=... --js='applyPaint && 0' (调试用，见 references)
 */
import fs from 'node:fs';

const args = Object.fromEntries(process.argv.slice(2).map(s => {
  const i = s.indexOf('=');
  if (i < 0) return [s, ''];
  return [s.slice(0, i).replace(/^--?/, ''), s.slice(i + 1)];   // --url=x 与 url=x 都吃
}));
const port = args.port || '9222';
const width = +(args.width || 1440);
const height = +(args.height || 900);
const url = args.url;
const out = args.out || '/tmp/shot.png';
const js = args.js || '';
const ready = args.ready || 'window.__ready === true';
const scroll = args.scroll;

async function cdpTarget() {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  return list.find(t => t.type === 'page');
}

const target = await cdpTarget();
if (!target) throw new Error('no page target');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const n = ++id;
  pending.set(n, m => m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result));
  ws.send(JSON.stringify({ id: n, method, params }));
});

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
await send('Page.navigate', { url });

let ok = false;
for (let i = 0; i < 180; i++) {
  await new Promise(r => setTimeout(r, 500));
  try {
    const r = await send('Runtime.evaluate', { expression: ready, returnByValue: true });
    if (r.result.value === true) { ok = true; break; }
  } catch (_) { /* 页面还在导航 */ }
}
if (!ok) {
  const t = await send('Runtime.evaluate', { expression: 'document.title + "|" + (window.__loadError||"")', returnByValue: true });
  console.error('not ready:', t.result.value);
  process.exit(2);
}
if (scroll !== undefined) {
  await send('Runtime.evaluate', {
    expression: `window.scrollTo({top:(document.documentElement.scrollHeight - innerHeight) * ${scroll},behavior:"instant"})`
  });
  await new Promise(r => setTimeout(r, +(args.wait || 2600)));   // 结尾段用 4200：镜头阻尼要 4s 才收敛
}
if (js) {
  const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
  console.log('eval:', JSON.stringify(r.result?.value ?? r.result?.description ?? null));
  await new Promise(r => setTimeout(r, +(args.jsWait || 2500)));
}
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
const info = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({info: window.__info, dbg: window.__debug})', returnByValue: true
});
console.log('saved', out, info.result.value || '');
ws.close();
