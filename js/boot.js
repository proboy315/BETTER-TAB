// Entry point for newtab.html. Reads config.json first, then starts the app, so every module
// that runs afterwards (js/app.js and its whole import tree) sees the configuration.
import { loadConfig } from './config.js';

await loadConfig();
await import('./app.js');
