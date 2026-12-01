// Headless-Chrome screenshots of page sections, plus an overflow check (dev tool).
//   node scripts/shot.mjs --url http://localhost:8137/ --width 1280 --out /path/prefix [--height 900] [--eval "js"] [--full] [selector …]
// Each selector: a shot of the first matching element (full page width, a
// little padding) → <prefix>-<i>.png. --full: the whole page. --eval runs JS
// in the page first (e.g. open the mobile menu). Always prints
// {scrollWidth, innerWidth, overflowing[]}: scrollWidth > innerWidth means
// the page scrolls sideways (a bug). Lazy images are loaded first.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = { width: '1280', height: '900', sels: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--full') opt.full = true;
  else if (a.startsWith('--')) opt[a.slice(2)] = args[++i];
  else opt.sels.push(a);
}
if (!opt.url || !opt.out) { console.error('need --url and --out'); process.exit(1); }
const W = Number(opt.width);
const H = Number(opt.height);
const port = 9300 + Math.floor(Math.random() * 2500);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-shot-'));
const chrome = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
const done = (code) => { try { chrome.kill('SIGKILL'); } catch {} setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }, 300); };
setTimeout(() => { console.error('timeout'); done(2); }, 60000);

async function pageSocket() {
  for (let i = 0; i < 150; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const p = list.find((t) => t.type === 'page');
      if (p) return p.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('chrome did not start');
}

try {
  const ws = new WebSocket(await pageSocket());
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  const waiters = [];
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      const { res, rej } = pending.get(d.id);
      pending.delete(d.id);
      if (d.error) rej(new Error(d.error.message)); else res(d.result);
    } else if (d.method) {
      for (const w of waiters.filter((x) => x.m === d.method)) { waiters.splice(waiters.indexOf(w), 1); w.r(d.params); }
    }
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const waitFor = (m) => new Promise((r) => waiters.push({ m, r }));
  const run = async (expression) => {
    const out = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (out.exceptionDetails) throw new Error(`page JS error: ${out.exceptionDetails.exception?.description || out.exceptionDetails.text}`);
    return out.result.value;
  };

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 600 });
  const loaded = waitFor('Page.loadEventFired');
  await send('Page.navigate', { url: opt.url });
  await loaded;
  await run(`Promise.all([...document.images].map((i) => { i.loading = 'eager'; return (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 5000); })).then(() => i.decode ? i.decode().catch(() => 0) : 0); })).then(() => 1)`);
  if (opt.eval) console.log('eval →', JSON.stringify(await run(opt.eval)));
  await new Promise((r) => setTimeout(r, 400));
  const info = await run(`(() => {
    const w = innerWidth;
    const clipped = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(hidden|auto|scroll|clip)/.test(s.overflowX)) return true; } return false; };
    const over = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1 && getComputedStyle(e).position !== 'fixed' && !clipped(e); }).slice(0, 6).map((e) => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : ''));
    return { scrollWidth: document.documentElement.scrollWidth, innerWidth: w, overflowing: over };
  })()`);
  console.log(JSON.stringify(info));

  const sels = opt.sels.length ? opt.sels : (opt.full ? [null] : []);
  let n = 0;
  for (const sel of sels) {
    n++;
    let clip;
    if (sel) {
      const r = await run(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const b = e.getBoundingClientRect(); return { y: b.top + scrollY, h: b.height }; })()`);
      if (!r) { console.log(`missing: ${sel}`); continue; }
      clip = { x: 0, y: Math.max(0, r.y - 12), width: W, height: Math.max(1, Math.min(r.h + 24, 5000)), scale: 1 };
    } else {
      const h = await run('document.documentElement.scrollHeight');
      clip = { x: 0, y: 0, width: W, height: Math.min(h, 16000), scale: 1 };
    }
    const shot = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
    const file = `${opt.out}-${n}.png`;
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log(`wrote ${file}${sel ? `  (${sel})` : ''}`);
  }
  ws.close();
  done(0);
} catch (err) {
  console.error(err.message);
  done(1);
}
