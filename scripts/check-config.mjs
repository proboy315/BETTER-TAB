// Checks that config.json and the safety copy in js/config.js have not drifted apart,
// and that the file has the shape the extension expects.
//
//   node scripts/check-config.mjs
//
// Run it after editing config.json. Exits non-zero (with a message) when something is off.

import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const cfg = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));

// 1. The safety copy inside js/config.js matches config.json exactly.
const { FALLBACK } = await import('../js/config.js');
try {
  assert.deepStrictEqual(FALLBACK, cfg);
} catch {
  console.error('✗ js/config.js FALLBACK has drifted from config.json.');
  console.error('  Regenerate it (keep the loader, replace the FALLBACK object) or fix config.json.');
  process.exit(1);
}

// 2. Shape: the sections every module reads, with usable values.
const problems = [];
const need = (obj, path) => {
  const got = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  if (got === undefined || got === null) problems.push(`missing ${path}`);
  return got;
};

const settings = need(cfg, 'settings');
if (settings && typeof settings !== 'object') problems.push('settings must be an object');

const engines = need(cfg, 'search.engines');
if (Array.isArray(engines)) {
  if (!engines.length) problems.push('search.engines is empty');
  for (const e of engines) {
    if (!e.id || !e.name) problems.push(`search engine missing id/name: ${JSON.stringify(e.id)}`);
    if (typeof e.url !== 'string' || !e.url.includes('{q}')) problems.push(`engine ${e.id}: url must be a template containing {q}`);
  }
} else if (engines !== undefined) problems.push('search.engines must be an array');

const services = need(cfg, 'watch.services');
if (Array.isArray(services)) {
  for (const s of services) {
    if (!s.id || !s.name || !s.setting) problems.push(`watch service missing id/name/setting: ${JSON.stringify(s.id)}`);
    try { new RegExp(s.match, s.flags || 'i'); } catch { problems.push(`watch service ${s.id}: bad "match" pattern`); }
  }
} else if (services !== undefined) problems.push('watch.services must be an array');

const modes = need(cfg, 'modes.list');
if (Array.isArray(modes)) {
  for (const m of modes) if (!m.id || !m.name || !Array.isArray(m.defaults)) problems.push(`mode ${m.id || '?'} needs id, name and defaults`);
} else if (modes !== undefined) problems.push('modes.list must be an array');

const builtins = need(cfg, 'wallpapers.builtins');
if (builtins && typeof builtins === 'object') {
  for (const [id, rec] of Object.entries(builtins)) if (!rec.name || !rec.bg) problems.push(`wallpaper ${id} needs name and bg`);
}

const widgets = need(cfg, 'widgets');
if (widgets) {
  if (!Array.isArray(widgets.sizes) || !widgets.sizes.length) problems.push('widgets.sizes must be a non-empty [[id, label]] list');
  if (!Array.isArray(widgets.order)) problems.push('widgets.order must be an array');
  if (!Array.isArray(widgets.hidden)) problems.push('widgets.hidden must be an array');
}

for (const path of ['update.repo', 'update.releaseZip', 'update.checkEveryHours',
  'weather.forecastUrl', 'weather.geocodeUrl',
  'depthEngine.modelUrl', 'depthEngine.modelSizeMb', 'depthEngine.cache',
  'gmail.feed', 'gmail.timeoutMs', 'gmail.maxAccounts',
  'limits.iconTtlDays', 'limits.maxModes']) need(cfg, path);

// 3. Every {u}-style template is a string (gmail feed and services).
if (typeof cfg.gmail?.feed === 'string' && !cfg.gmail.feed.includes('{u}')) problems.push('gmail.feed must contain {u}');
for (const s of cfg.gmail?.services || []) if (typeof s.url !== 'string' || !s.url.includes('{u}')) problems.push(`gmail service ${s.id}: url must contain {u}`);

if (problems.length) {
  console.error('✗ config.json problems:');
  for (const p of problems) console.error('  -', p);
  process.exit(1);
}
console.log('✓ config.json matches the safety copy and has the expected shape');
