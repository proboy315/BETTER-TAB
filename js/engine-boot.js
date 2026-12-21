// Entry point for engine.html. Same pattern as js/boot.js: configuration first, then the page.
import { loadConfig } from './config.js';

await loadConfig();
await import('./engine.js');
