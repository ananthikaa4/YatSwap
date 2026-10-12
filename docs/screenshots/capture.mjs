/**
 * Capture UI screenshots with headless Chrome/Edge over the DevTools
 * protocol (no extra npm packages - uses Node's built-in WebSocket).
 *
 *   node docs/screenshots/capture.mjs
 *
 * Env:
 *   APP_URL      React app       (default http://localhost:5173)
 *   LANDING_URL  landing page    (default http://localhost:5000)
 *   BROWSER      chrome/edge exe (default: Chrome, then Edge)
 *
 * Logged-in pages use the demo session (dev auth bypass) of a seeded user.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = process.env.APP_URL || 'http://localhost:5173';
const LANDING = process.env.LANDING_URL || 'http://localhost:5000';
const API = process.env.API_URL || `${LANDING}/api`;
const PORT = 9333;

const BROWSERS = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const browserPath = BROWSERS.find((p) => existsSync(p));
if (!browserPath) throw new Error('No Chrome/Edge found - set BROWSER=/path/to/chrome');

/** [file name, url, viewport widths, demo user or null] */
const SHOTS = [
  ['landing', `${LANDING}/`, [360, 768, 1280], null],
  ['login', `${APP}/login`, [360, 1280], null],
  ['about', `${APP}/about`, [360, 1280], null],
  ['project', `${APP}/project`, [360, 1280], null],
  ['dashboard', `${APP}/dashboard`, [360, 1280], 'ananya'],
  ['journeys', `${APP}/journeys`, [1280], 'lakshmi'],
  ['journey-detail', `${APP}/journeys/:firstJourney`, [360, 1280], 'ananya'],
  ['request-form', `${APP}/requests/new?journey=:secondJourney&types=LB,SL`, [1280], 'ananya'],
  ['requests', `${APP}/requests`, [1280], 'meena'],
  ['matches', `${APP}/matches`, [1280], 'ananya'],
  ['match-detail', `${APP}/matches/:firstMatch`, [360, 1280], 'ananya'],
  ['regroup', `${APP}/regroup`, [1280], 'lakshmi'],
  ['yatribot', `${APP}/bot`, [360, 1280], 'meena'],
  ['profile', `${APP}/profile`, [1280], 'debjani'],
  ['not-found', `${APP}/this-page-does-not-exist`, [360], 'ananya'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- resolve :placeholders through the API ---------- */
async function apiGet(user, url) {
  const res = await fetch(`${API}${url}`, { headers: { Authorization: `Bearer dev:${user}@yatswap.demo` } });
  return (await res.json()).data;
}
async function resolveUrl(url, user) {
  if (!url.includes(':first') && !url.includes(':second')) return url;
  const journeys = await apiGet(user, '/journeys');
  const matches = await apiGet(user, '/matches');
  return url
    .replace(':firstJourney', journeys?.[0]?.id || '')
    .replace(':secondJourney', journeys?.[1]?.id || journeys?.[0]?.id || '')
    .replace(':firstMatch', matches?.[0]?.id || '');
}

/* ---------- minimal CDP client ---------- */
async function connect() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' });
      const { webSocketDebuggerUrl } = await res.json();
      const ws = new WebSocket(webSocketDebuggerUrl);
      await new Promise((ok, fail) => {
        ws.onopen = ok;
        ws.onerror = fail;
      });
      let id = 0;
      const pending = new Map();
      const listeners = new Map();
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && pending.has(msg.id)) {
          pending.get(msg.id)(msg);
          pending.delete(msg.id);
        } else if (msg.method && listeners.has(msg.method)) {
          listeners.get(msg.method)(msg.params);
        }
      };
      // Every command times out so one stuck page can't hang the whole run.
      const send = (method, params = {}, timeoutMs = 20000) =>
        new Promise((resolve, reject) => {
          id += 1;
          const myId = id;
          const timer = setTimeout(() => {
            pending.delete(myId);
            reject(new Error(`${method} timed out`));
          }, timeoutMs);
          pending.set(myId, (m) => {
            clearTimeout(timer);
            if (m.error) reject(new Error(`${method}: ${m.error.message}`));
            else resolve(m.result);
          });
          ws.send(JSON.stringify({ id: myId, method, params }));
        });
      const once = (method) => new Promise((resolve) => listeners.set(method, resolve));
      return { send, once, close: () => ws.close() };
    } catch {
      await sleep(250);
    }
  }
  throw new Error('Could not connect to the browser');
}

/* ---------- main ---------- */
const profileDir = mkdtempSync(path.join(tmpdir(), 'yatswap-shots-'));
const browser = spawn(browserPath, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profileDir}`,
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--force-prefers-reduced-motion',
]);

try {
  const cdp = await connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  const go = async (url) => {
    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.navigate', { url });
    await Promise.race([loaded, sleep(8000)]);
  };

  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  let currentUser;
  for (const [name, rawUrl, widths, user] of SHOTS) {
    if (only && !only.includes(name)) continue;
    // Switch demo session when the user changes (the app reads it from localStorage).
    // A static asset on the app origin is used so no React redirect interferes.
    if (user !== currentUser) {
      await go(`${APP}/favicon.svg`);
      await cdp.send('Runtime.evaluate', {
        expression: user
          ? `localStorage.setItem('yatswap.devSession', JSON.stringify({ token: 'dev:${user}@yatswap.demo', email: '${user}@yatswap.demo', displayName: '' })); sessionStorage.clear(); true`
          : `localStorage.clear(); sessionStorage.clear(); true`,
      });
      currentUser = user;
    }
    const url = await resolveUrl(rawUrl, user || 'ananya');
    console.log(`-> ${name}: ${url}`);

    for (const width of widths) {
      const mobile = width < 600;
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 780 : 900, deviceScaleFactor: 1, mobile });
      await go(url);
      await sleep(1800); // let API data and fonts settle

      // Grow the viewport to the full page height (capped) for one tall image.
      const { cssContentSize } = await cdp.send('Page.getLayoutMetrics');
      const height = Math.min(Math.ceil(cssContentSize.height), 5000);
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await sleep(300);

      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, 60000);
      const file = path.join(HERE, `${name}-${width}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log(`saved ${path.basename(file)} (${width}x${height})`);
    }
  }
  cdp.close();
} finally {
  browser.kill();
  await sleep(500);
  try {
    rmSync(profileDir, { recursive: true, force: true });
  } catch {
    /* profile dir may still be locked on Windows */
  }
}
