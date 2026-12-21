// Rebuilds js/config.js (the loader + its safety copy) from config.json.
//
//   node scripts/update-config-js.mjs
//
// Run after editing config.json so the FALLBACK copy inside js/config.js matches it again;
// scripts/check-config.mjs fails when the two have drifted. The loader half of js/config.js
// lives in this file's template — edit the template here, not js/config.js directly.
import { readFileSync, writeFileSync, statSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const json = readFileSync(new URL('config.json', root), 'utf8').trimEnd();

const header = `// Loads config.json — the one file with BetterTab's configuration.
//
// config.json is the source of truth: settings defaults, search engines, modes, wallpapers,
// the widget catalog, external endpoints and limits all live there. Edit it, reload the
// extension (chrome://extensions -> the reload arrow) and open a new tab.
//
// FALLBACK below is a safety copy of config.json, used only when the file cannot be read
// (deleted, damaged, or the page opened somewhere without file access), so a missing config
// never leaves a blank new tab. After editing config.json, run
// "node scripts/update-config-js.mjs" to refresh this copy (scripts/check-config.mjs checks it).
import { note } from './quiet-errors.js';

const CONFIG_URL = new URL('../config.json', import.meta.url);

export const FALLBACK = `;

const footer = `;

let loaded = null;

/** Values from config.json win; anything missing falls back to the safety copy. Objects merge
 *  key by key, arrays and single values replace outright. */
function merge(base, over) {
  if (base && over && typeof base === 'object' && typeof over === 'object'
      && !Array.isArray(base) && !Array.isArray(over)) {
    const out = { ...base };
    for (const [k, v] of Object.entries(over)) out[k] = k in base ? merge(base[k], v) : v;
    return out;
  }
  return over === undefined ? base : over;
}

/** Read config.json once. Never rejects: a bad file falls back to the built-in copy. */
export async function loadConfig() {
  if (loaded) return loaded;
  try {
    const res = await fetch(CONFIG_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const file = await res.json();
    if (!file || typeof file !== 'object' || Array.isArray(file)) throw new Error('not an object');
    loaded = merge(FALLBACK, file);
  } catch (err) {
    note('config.json could not be read; using built-in defaults', err);
    loaded = FALLBACK;
  }
  return loaded;
}

/** The configuration. Before loadConfig() runs (or after it failed) this is the safety copy. */
export const getConfig = () => loaded || FALLBACK;
`;

writeFileSync(new URL('js/config.js', root), header + json + footer);
console.log('js/config.js written:', statSync(new URL('js/config.js', root)).size, 'bytes');
