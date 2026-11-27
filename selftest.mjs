// Self-test driver for Turkey Run (maker's own tool, not part of the entry).
// Serves game/, drives it in headless Chromium over CDP with real key events,
// plays through the stages, and saves screenshots. Node 22, no dependencies:
// uses the global WebSocket client and the Playwright chromium-headless-shell
// binary when present, else any chromium on PATH.
//
// Usage: node selftest.mjs [--port 8931] [--shots dir] [--full]
//   --full  : also auto-play to the ESCAPED screen (takes ~2 minutes)
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = join(HERE, 'game');
const SHOTS_DIR = join(HERE, 'screenshots');
const args = new Set(process.argv.slice(2));
const FULL = args.has('--full');
const PORT = 8931;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };

function serve() {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(GAME_DIR, path === '/' ? 'index.html' : path);
    if (!file.startsWith(GAME_DIR) || !existsSync(file)) { res.writeHead(404); res.end('nf'); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

function findChrome() {
  const shell = join(os.homedir(), '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
  if (existsSync(shell)) return shell;
  for (const name of ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable']) {
    try { return execFileSync('which', [name], { encoding: 'utf8' }).trim(); } catch { /* next */ }
  }
  throw new Error('no chromium found');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 0; this.pending = new Map(); this.events = []; }
  async open() {
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { this.pending.get(d.id)(d); this.pending.delete(d.id); }
      else if (d.method) this.events.push(d);
    };
  }
  call(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, (d) => (d.error ? reject(new Error(method + ': ' + JSON.stringify(d.error))) : resolve(d.result)));
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
    return r.result.value;
  }
  async shot(path) {
    const r = await this.call('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    writeFileSync(path, Buffer.from(r.data, 'base64'));
    return path;
  }
  async key(type, key, code, keyCode) {
    await this.call('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  }
  async press(key, code, keyCode) {
    await this.key('keyDown', key, code, keyCode);
    await this.key('keyUp', key, code, keyCode);
  }
  async consoleErrors() {
    return this.events.filter((e) => e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      .map((e) => e.params.entry.text + ' ' + (e.params.entry.url || ''));
  }
}

async function main() {
  mkdirSync(SHOTS_DIR, { recursive: true });
  const server = await serve();
  const chrome = findChrome();
  const port = 9333;
  const proc = spawn(chrome, [`--remote-debugging-port=${port}`, '--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=1280,800', '--hide-scrollbars', `http://127.0.0.1:${PORT}/`], { stdio: 'ignore' });
  const errors = [];
  try {
    let targets;
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); break; } catch { /* retry */ }
    }
    if (!targets) throw new Error('chrome devtools did not come up');
    const page = targets.find((t) => t.type === 'page');
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.open();
    await cdp.call('Page.enable');
    await cdp.call('Runtime.enable');
    await cdp.call('Log.enable');
    await sleep(2500);

    const snap = () => cdp.eval('window.__turkeyGame && window.__turkeyGame.snapshot()');
    const log = (m, s) => console.log(`[selftest] ${m}`, s ? JSON.stringify(s) : '');

    // 1. title screen renders, no page error
    let s = await snap();
    log('title snapshot', s);
    if (!s || s.state !== 'title') throw new Error('not on title screen: ' + JSON.stringify(s));
    if (await cdp.eval('window.__turkeyError || null')) throw new Error('page error: ' + await cdp.eval('window.__turkeyError'));
    await cdp.shot(join(SHOTS_DIR, '1-title.jpg'));

    // 2. start the game with a real keypress, play stage 1
    await cdp.press(' ', 'Space', 32);
    await sleep(500);
    s = await snap();
    log('after start', s);
    if (s.state !== 'playing') throw new Error('game did not start');

    // auto-player: jump when an obstacle is near, slide under lanterns, dash when the farmer is close
    const t0 = Date.now();
    let shot2 = false, shot3 = false;
    let lastStage = 'farmyard';
    while (Date.now() - t0 < (FULL ? 210000 : 45000)) {
      s = await snap();
      if (!s) throw new Error('snapshot lost');
      if (s.state === 'caught') {
        log('caught during play', s);
        await cdp.shot(join(SHOTS_DIR, '4-caught.jpg'));
        break;
      }
      if (s.state === 'escaped') { log('escaped!', s); break; }
      if (s.stage !== lastStage) { log('stage -> ' + s.stage, s); lastStage = s.stage; }
      if (!shot2 && s.distanceM > 60) { await cdp.shot(join(SHOTS_DIR, '2-play-farmyard.jpg')); shot2 = true; log('shot 2 taken', s); }
      if (!shot3 && s.stage === 'kitchen') {
        const near = (s.obstacles || []).some((o) => o.x > 280 && o.x < 900);
        if (near || s.distanceM > 800) { await cdp.shot(join(SHOTS_DIR, '3-play-kitchen.jpg')); shot3 = true; log('shot 3 taken', s); }
      }
      // simple bot: look at the nearest obstacle still ahead of the turkey
      const ahead = (s.obstacles || []).filter((o) => o.x + 60 > 280);
      const ob = ahead[0];
      if (ob) {
        const dist = ob.x - 280;
        if (ob.kind === 'lantern' && dist < 240 && dist > -20) { await cdp.press('ArrowDown', 'ArrowDown', 40); }
        else if (ob.kind === 'knife' && dist < 240 && dist > 0) { await cdp.press('Shift', 'ShiftLeft', 16); }
        else if (dist < 200 && dist > 0) { await cdp.press(' ', 'Space', 32); }
      }
      if (s.farmerGap < 60) { await cdp.press('Shift', 'ShiftLeft', 16); }
      await sleep(120);
    }
    s = await snap();
    log('end of play loop', s);

    // 3. if we got caught, capture the caught screen; if still playing, force a caught
    //    screen by idling (no jumps) to verify the end screen renders
    if (s.state === 'playing') {
      log('still playing; idling to get caught for the end-screen check');
      const t1 = Date.now();
      while (Date.now() - t1 < 60000) {
        s = await snap();
        if (s.state === 'caught' || s.state === 'escaped') break;
        await sleep(300);
      }
      log('after idle', s);
    }
    if (s.state === 'caught') {
      await sleep(400);
      await cdp.shot(join(SHOTS_DIR, '4-caught.jpg'));
      // 4. restart works (R key)
      await cdp.press('r', 'KeyR', 82);
      await sleep(600);
      s = await snap();
      log('after restart', s);
      if (s.state !== 'playing') throw new Error('restart failed: ' + JSON.stringify(s));
    } else if (s.state === 'escaped') {
      await cdp.shot(join(SHOTS_DIR, '4-escaped.jpg'));
      log('escaped screen captured', s);
    }

    // 5. console errors?
    const errs = await cdp.consoleErrors();
    const pageErr = await cdp.eval('window.__turkeyError || null');
    if (pageErr) errs.push(pageErr);
    if (errs.length) { console.log('[selftest] CONSOLE ERRORS:', errs); errors.push(...errs); }
    else console.log('[selftest] no console errors');

    // 6. check screenshots exist and are within the gate's caps
    const { statSync, readdirSync } = await import('node:fs');
    for (const f of readdirSync(SHOTS_DIR)) {
      const st = statSync(join(SHOTS_DIR, f));
      console.log(`[selftest] shot ${f}: ${st.size} bytes`);
      if (st.size > 262144) errors.push(`${f} over 256 KiB`);
    }
    console.log(errors.length ? '[selftest] FAILED: ' + errors.join(' | ') : '[selftest] PASSED');
    process.exitCode = errors.length ? 1 : 0;
  } finally {
    proc.kill('SIGKILL');
    server.close();
  }
}

main().catch((e) => { console.error('[selftest] FATAL', e); process.exit(1); });
