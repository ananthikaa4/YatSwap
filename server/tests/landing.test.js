/**
 * Landing page tests: CSP headers for the 3D coach viewer, the lazy
 * facade markup, and Hindi/Tamil coverage of the new strings.
 * No database is needed - only the static landing page is requested.
 */
'use strict';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.DEV_AUTH_BYPASS = 'true';
process.env.GROQ_API_KEY = '';
process.env.PNR_PROVIDER = 'mock';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const request = require('supertest');
const app = require('../src/app');

const LANDING = path.join(__dirname, '..', 'public', 'landing');
const MODEL_URL = 'https://sketchfab.com/3d-models/compartment-train-indian-3ac-irctc-8f30ebeee5d4467e8995fb016a7e18bb';
const AUTHOR_URL = 'https://sketchfab.com/bhuvanaesh';

describe('landing page', () => {
  test('CSP allows only the Sketchfab script and frame origins on top of self', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    const directives = res.headers['content-security-policy'].split(';').map((d) => d.trim());
    const find = (name) => directives.find((d) => d.startsWith(`${name} `));

    expect(find('script-src')).toBe("script-src 'self' https://static.sketchfab.com");
    expect(find('frame-src')).toBe("frame-src 'self' https://sketchfab.com");
    expect(find('default-src')).toBe("default-src 'self'");
    expect(find('img-src')).toBe("img-src 'self' data: https:");
  });

  test('hero ships the 3D coach poster, credit links and no iframe in the HTML', async () => {
    const res = await request(app).get('/');
    const html = res.text;
    // The 3D coach is the full-bleed hero background, behind the text.
    expect(html).toMatch(/<section class="hero"[\s\S]*<div class="stage" id="coach">\s*<img class="coach-poster"/);
    expect(html).toContain(`href="${MODEL_URL}"`);
    expect(html).toContain(`href="${AUTHOR_URL}"`);
    // The viewer script and iframe are added by script.js after load, never in the markup.
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('sketchfab-viewer-1.12.1.js');
    // The old click-to-load card, berth legend and drag caption are gone.
    expect(html).not.toContain('coachLoad');
    expect(html).not.toContain('coach-credit-corner');
    expect(html).not.toContain('stage-caption');
    expect(html).not.toContain('coach.drag');
  });

  test('the coach background moves on its own and takes no pointer input', () => {
    const css = fs.readFileSync(path.join(LANDING, 'styles.css'), 'utf8');
    const src = fs.readFileSync(path.join(LANDING, 'script.js'), 'utf8');
    // Decorative background: no grab cursor, no pointer events, no focus.
    expect(css).toMatch(/\.hero-stage\s*{[^}]*pointer-events:\s*none/);
    expect(css).not.toContain('cursor: grab');
    expect(src).toContain("tabindex: '-1'");
    // The camera drifts by itself, and stops when the hero is out of sight.
    expect(src).toContain('startCameraDrift');
    expect(src).toContain('stopCoachDrift');
    expect(src).toMatch(/panSeconds:\s*\d+/);
    expect(src).toMatch(/zoomSeconds:\s*\d+/);
  });

  test('every visible string on the page has Hindi and Tamil translations', () => {
    const html = fs.readFileSync(path.join(LANDING, 'index.html'), 'utf8');
    const src = fs.readFileSync(path.join(LANDING, 'script.js'), 'utf8');
    const ctx = { document: { addEventListener() {} }, window: {} };
    vm.runInNewContext(`${src}\n;globalThis.__out = { I18N, EN_DYNAMIC };`, ctx);
    const { I18N, EN_DYNAMIC } = ctx.__out;

    const keys = [...new Set([...html.matchAll(/data-i18n(?:-alt)?="([^"]+)"/g)].map((m) => m[1]))];
    expect(keys.length).toBeGreaterThan(30);
    const missing = keys.filter((key) => !I18N.hi[key] || !I18N.ta[key]);
    expect(missing).toEqual([]);

    ['js.coachFrameTitle', 'js.pnrInvalid'].forEach((key) => {
      expect(EN_DYNAMIC[key]).toBeTruthy();
      expect(I18N.hi[key]).toBeTruthy();
      expect(I18N.ta[key]).toBeTruthy();
    });
  });

  test('the landing page uses no emoji (icons are outline SVGs)', () => {
    const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
    ['index.html', 'styles.css', 'script.js'].forEach((file) => {
      const text = fs.readFileSync(path.join(LANDING, file), 'utf8');
      expect({ file, emoji: emoji.test(text) }).toEqual({ file, emoji: false });
    });
  });
});
