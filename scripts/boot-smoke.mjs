// Boots the new tab page headlessly (jsdom) and fails if anything throws.
//
//   npm install        (once — pulls jsdom + fake-indexeddb)
//   node scripts/boot-smoke.mjs
//
// It loads newtab.html, wires the browser APIs jsdom is missing, seeds a saved state that
// includes the Calculator / Countdown / Stopwatch widgets, imports js/boot.js — exactly what
// the extension's <script type="module"> does — and then checks that the page came up: the
// search bar, the dock, the widget picker and all three widgets, with a couple of
// interactions (calculator keys, stopwatch start, adding a countdown).
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import 'fake-indexeddb/auto';

const root = new URL('..', import.meta.url);
const html = readFileSync(new URL('newtab.html', root), 'utf8');

const problems = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => {
  // jsdom's "not implemented" noise (canvas, navigation) is expected; real script errors are not.
  if (!/Not implemented/.test(e.message)) problems.push('jsdom: ' + e.message);
});
// Handled-failure notes that are expected under Node (no extension background, no file://
// fetch — both covered elsewhere): keep them out of this test's output.
const realDebug = console.debug;
console.debug = (...args) => {
  const msg = String(args[1] ?? '');
  if (/config\.json could not be read|Gmail accounts not readable/.test(msg)) return;
  realDebug(...args);
};

const dom = new JSDOM(html, { url: 'http://localhost/newtab.html', pretendToBeVisual: true, virtualConsole: vc });
const { window } = dom;

/* ---------- browser APIs jsdom does not implement ---------- */
class ResizeObserverStub {
  observe() {} unobserve() {} disconnect() {}
}
class IntersectionObserverStub {
  observe() {} unobserve() {} disconnect() {}
}
window.ResizeObserver ??= ResizeObserverStub;
window.IntersectionObserver ??= IntersectionObserverStub;
window.matchMedia ??= () => ({ matches: false, media: '', onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
window.Element.prototype.scrollIntoView ??= function () {};
window.Element.prototype.animate ??= function () { return { finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {} }; };
window.PointerEvent ??= window.MouseEvent;
window.HTMLDialogElement.prototype.showModal ??= function () { this.setAttribute('open', ''); this.open = true; };
window.HTMLDialogElement.prototype.close ??= function () { this.removeAttribute('open'); this.open = false; };
// A 2D context stand-in: enough for letter tiles and the palette's guarded sampling.
const ctx2d = () => ({
  drawImage() {}, fillRect() {}, fillText() {}, clearRect() {},
  createLinearGradient: () => ({ addColorStop() {} }),
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  measureText: () => ({ width: 10 }),
  set fillStyle(v) {}, get fillStyle() { return '#000'; },
  set font(v) {}, get font() { return ''; },
  set textAlign(v) {}, get textAlign() { return 'left'; },
  set textBaseline(v) {}, get textBaseline() { return 'alphabetic'; },
});
window.HTMLCanvasElement.prototype.getContext = function () { return ctx2d(); };
window.HTMLCanvasElement.prototype.toDataURL = function () { return 'data:image/png;base64,'; };
window.AudioContext = class { constructor() { this.currentTime = 0; this.destination = {}; } createOscillator() { return { frequency: { value: 0 }, connect() {}, start() {}, stop() {} }; } createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; } close() {} };

/* ---------- expose the window as globals (module code uses bare names) ---------- */
// Window methods sit on the prototype chain, so collect own + inherited names, then gap-fill.
const names = new Set();
for (let p = window; p; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) names.add(k);
for (const key of names) {
  if (key in globalThis) continue; // keep Node's fetch, URL, crypto, …
  try { globalThis[key] = window[key]; } catch { /* read-only */ }
}
// …and bind the ones that are called bare, so `this` is the window (no Illegal invocation).
for (const fn of ['addEventListener', 'removeEventListener', 'dispatchEvent', 'getSelection', 'getComputedStyle',
  'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'scrollTo', 'scrollBy', 'open', 'focus', 'blur']) {
  if (typeof window[fn] === 'function') globalThis[fn] = window[fn].bind(window);
}
globalThis.window = window;
globalThis.__SMOKE_ERRORS = [];
window.addEventListener('error', (e) => globalThis.__SMOKE_ERRORS.push('window error: ' + (e.message || e.error)));
process.on('unhandledRejection', (r) => globalThis.__SMOKE_ERRORS.push('unhandled rejection: ' + (r && r.stack || r)));
process.on('uncaughtException', (r) => globalThis.__SMOKE_ERRORS.push('uncaught: ' + (r && r.stack || r)));

/* ---------- seed a saved state: empty modes plus the three tool widgets ---------- */
const widget = (type, data = {}) => ({ id: type + '-test', type, size: '2x2', data });
window.localStorage.setItem('state', JSON.stringify({
  v: 2,
  settings: { updateCheck: false, weatherOn: false, clockColor: 'white' },
  activeProfile: 'chill',
  profiles: [
    { id: 'chill', name: 'Chill', apps: [], wallpaper: 'dusk', widgets: [widget('calc'), widget('countdown', { events: [{ id: 'e1', name: 'Trip', date: '2027-06-15' }] }), widget('stopwatch')] },
    { id: 'work', name: 'Work', apps: [], wallpaper: 'builtin', widgets: [] },
  ],
  notesAdded: true, prairieDefault: true, duskDefault: true, wxLocSet: true,
}));

/* ---------- boot exactly like the page's module script ---------- */
const $ = (s) => window.document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 8000) {
  const end = Date.now() + ms;
  for (;;) {
    let ok = false;
    try { ok = fn(); } catch { /* keep polling */ }
    if (ok) return true;
    if (Date.now() > end) return false;
    await wait(50);
  }
}
const fail = (msg) => problems.push(msg);

try {
  await import(new URL('js/boot.js', root));
} catch (e) {
  fail('boot.js import threw: ' + (e && e.stack || e));
}

const up = await until(() => $('.sr-bar') && $('.widget.type-calc') && $('.widget.type-countdown') && $('.widget.type-stopwatch'));
if (!up) {
  fail('page did not finish booting (search bar / widgets missing)'
    + ($ ? '' : '')
    + ($('#btRecover') ? ' — recovery screen shown' : ''));
}
if ($('#btRecover')) fail('recovery screen shown: ' + ($('#btRecover p')?.textContent || ''));
for (const e of globalThis.__SMOKE_ERRORS) fail(e);

/* ---------- interactions ---------- */
if (up) {
  const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  const key = (el, k) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

  // Calculator: 7, then keyboard-typed 8 → 78, + 2 = → 80
  const calc = $('.widget.type-calc');
  const press = (k) => click(calc.querySelector(`.cl-keys [data-k="${k}"]`));
  press('7');
  const eight = calc.querySelector('[data-k="8"]');
  eight.focus();
  key(eight, '8');
  if (calc.querySelector('.cl-display')?.textContent !== '78') fail('calculator: keyboard input did not work');
  for (const k of ['+', '2', '=']) press(k);
  const shown = calc.querySelector('.cl-display')?.textContent;
  if (shown !== '80') fail('calculator: expected 80 after 78+2=, got ' + JSON.stringify(shown));

  // Stopwatch: start → Pause, laps list toggles.
  const sw = $('.widget.type-stopwatch');
  click(sw.querySelector('.sw-go'));
  await wait(120);
  if (sw.querySelector('.sw-go')?.textContent !== 'Pause') fail('stopwatch: did not start');
  click(sw.querySelector('.sw-lap'));
  if (!sw.querySelector('.sw-lap-row')) fail('stopwatch: lap not listed');
  click(sw.querySelector('.sw-go'));
  if (sw.querySelector('.sw-go')?.textContent !== 'Resume') fail('stopwatch: did not pause');

  // Countdown: the seeded event shows; the add form adds another.
  const cd = $('.widget.type-countdown');
  if (!/Trip/.test(cd.textContent)) fail('countdown: seeded event missing');
  if (!/in \d+ days/.test(cd.textContent)) fail('countdown: no day count shown');
  click(cd.querySelector('.cd-fab'));
  cd.querySelector('.cd-in-name').value = 'Deadline';
  cd.querySelector('.cd-in-date').value = '2026-12-31';
  cd.querySelector('.cd-add').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  if (!/Deadline/.test(cd.textContent)) fail('countdown: adding an event failed');

  // The + menu lists widget cards from config.json's order: To-do first, Stopwatch last.
  click($('#addBtn'));
  const cards = [...window.document.querySelectorAll('#widgetCards .widget-card .wc-name')].map((n) => n.textContent);
  if (cards.length < 17) fail('widget picker: expected at least 17 cards, got ' + cards.length);
  if (cards[0] !== 'To-do') fail('widget picker: first card should be To-do, got ' + cards[0]);
  if (cards[cards.length - 1] !== 'Stopwatch') fail('widget picker: last card should be Stopwatch, got ' + cards[cards.length - 1]);
}

for (const e of globalThis.__SMOKE_ERRORS) if (!problems.includes(e)) problems.push(e);

if (problems.length) {
  console.error('✗ boot smoke test failed:');
  for (const p of problems) console.error('  -', String(p).split('\n').slice(0, 6).join('\n    '));
  process.exit(1);
}
console.log('✓ new tab boots headlessly; search bar, dock, picker and calc/countdown/stopwatch all work');
process.exit(0);
