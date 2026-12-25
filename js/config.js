// Loads config.json — the one file with BetterTab's configuration.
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

export const FALLBACK = {
  "_readme": "BetterTab's one configuration file. Everything here is read at boot by js/config.js — edit it, reload the extension (chrome://extensions → ↻) and open a new tab. If this file is ever missing or damaged, the built-in safety copy in js/config.js keeps the extension working. Keys you leave out fall back to that safety copy, so you can change just one thing. widgets.order controls the order of widget cards in the + menu (unknown ids are ignored, types not listed appear at the end); widgets.hidden hides types from the + menu without deleting widgets already placed.",

  "settings": {
    "brandfetchId": "",
    "clock24": false,
    "clockMini": false,
    "night": false,
    "barStyle": "bar",
    "barCount": 8,
    "barScale": 100,
    "showAdvanced": false,
    "widgetsShown": true,
    "searchOn": true,
    "searchEngine": "google",
    "watchOn": true,
    "watchInWork": false,
    "continueWatching": true,
    "watchNetflix": true,
    "watchHotstar": true,
    "modesOn": true,
    "splitModes": false,
    "updateCheck": true,
    "weatherOn": false,
    "weatherUnit": "celsius",
    "weatherLoc": null,
    "clockScale": 100,
    "clockWeight": 400,
    "clockColor": "default",
    "clockCustom": "#ffb36b",
    "wallBlur": 0,
    "clockFade": 0
  },

  "search": {
    "engines": [
      { "id": "google", "name": "Google", "host": "google.com", "ph": "Search Google or jump to an app", "url": "https://www.google.com/search?q={q}" },
      { "id": "claude", "name": "Claude", "host": "claude.ai", "ph": "Ask Claude anything or open an app", "url": "https://claude.ai/new?q={q}" },
      { "id": "chatgpt", "name": "ChatGPT", "host": "chatgpt.com", "ph": "Ask ChatGPT anything or open an app", "url": "https://chatgpt.com/?q={q}" },
      { "id": "gemini", "name": "Gemini", "host": "gemini.google.com", "ph": "Ask Gemini anything or open an app", "url": "https://gemini.google.com/app?q={q}", "copy": true },
      { "id": "perplexity", "name": "Perplexity", "host": "perplexity.ai", "ph": "Ask Perplexity or open an app", "url": "https://www.perplexity.ai/search?q={q}" },
      { "id": "youtube", "name": "YouTube", "host": "youtube.com", "ph": "Find a video or open an app", "url": "https://www.youtube.com/results?search_query={q}" },
      { "id": "duckduckgo", "name": "DuckDuckGo", "host": "duckduckgo.com", "ph": "Search privately or jump to an app", "url": "https://duckduckgo.com/?q={q}" },
      { "id": "bing", "name": "Bing", "host": "bing.com", "ph": "Search Bing or jump to an app", "url": "https://www.bing.com/search?q={q}" },
      { "id": "yahoo", "name": "Yahoo", "host": "yahoo.com", "ph": "Search Yahoo or jump to an app", "url": "https://search.yahoo.com/search?p={q}" },
      { "id": "brave", "name": "Brave Search", "host": "search.brave.com", "ph": "Search Brave or jump to an app", "url": "https://search.brave.com/search?q={q}" },
      { "id": "wikipedia", "name": "Wikipedia", "host": "wikipedia.org", "ph": "Look something up or open an app", "url": "https://en.wikipedia.org/w/index.php?search={q}" },
      { "id": "maps", "name": "Google Maps", "host": "maps.google.com", "ph": "Find a place or open an app", "url": "https://www.google.com/maps/search/{q}" },
      { "id": "amazon", "name": "Amazon", "host": "amazon.in", "ph": "Shop Amazon or open an app", "url": "https://www.amazon.in/s?k={q}" },
      { "id": "github", "name": "GitHub", "host": "github.com", "ph": "Find code on GitHub or open an app", "url": "https://github.com/search?q={q}" },
      { "id": "reddit", "name": "Reddit", "host": "reddit.com", "ph": "Search Reddit or open an app", "url": "https://www.reddit.com/search/?q={q}" }
    ]
  },

  "watch": {
    "services": [
      { "id": "prime", "name": "Prime Video", "setting": "continueWatching", "color": "#1399ff", "match": "primevideo\\.com|amazon\\.[a-z.]+\\/(gp\\/video|prime)", "flags": "i" },
      { "id": "netflix", "name": "Netflix", "setting": "watchNetflix", "color": "#e50914", "match": "netflix\\.com", "flags": "i" },
      { "id": "hotstar", "name": "JioHotstar", "setting": "watchHotstar", "color": "#1f6fe5", "match": "hotstar\\.com", "flags": "i" }
    ]
  },

  "modes": {
    "extraIcon": "<svg viewBox='0 0 24 24' width='15' height='15' aria-hidden='true'><path fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round' d='M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z'/></svg>",
    "list": [
      {
        "id": "chill",
        "name": "Chill",
        "icon": "<svg viewBox='0 0 24 24' width='15' height='15' aria-hidden='true'><path fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round' d='M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5'/></svg>",
        "defaults": [
          ["YouTube", "https://www.youtube.com/"],
          ["Netflix", "https://www.netflix.com/"],
          ["Prime Video", "https://www.primevideo.com/"],
          ["Spotify", "https://open.spotify.com/"]
        ]
      },
      {
        "id": "work",
        "name": "Work",
        "icon": "<svg viewBox='0 0 24 24' width='15' height='15' aria-hidden='true'><g fill='none' stroke='currentColor' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'><rect x='3' y='7' width='18' height='13' rx='2.5'/><path d='M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18'/></g></svg>",
        "defaults": [
          ["Gmail", "https://mail.google.com/"],
          ["Calendar", "https://calendar.google.com/"],
          ["GitHub", "https://github.com/"],
          ["Notion", "https://www.notion.so/"]
        ]
      }
    ]
  },

  "popular": {
    "chill": [
      ["YouTube", "https://www.youtube.com/"],
      ["Netflix", "https://www.netflix.com/"],
      ["Prime Video", "https://www.primevideo.com/"],
      ["Spotify", "https://open.spotify.com/"],
      ["Instagram", "https://www.instagram.com/"],
      ["WhatsApp", "https://web.whatsapp.com/"],
      ["YouTube Music", "https://music.youtube.com/"],
      ["X", "https://x.com/"],
      ["Reddit", "https://www.reddit.com/"],
      ["Twitch", "https://www.twitch.tv/"],
      ["Disney+", "https://www.disneyplus.com/"],
      ["JioHotstar", "https://www.hotstar.com/"],
      ["Crunchyroll", "https://www.crunchyroll.com/"],
      ["Apple TV", "https://tv.apple.com/"],
      ["Pinterest", "https://www.pinterest.com/"]
    ],
    "work": [
      ["Gmail", "https://mail.google.com/"],
      ["Calendar", "https://calendar.google.com/"],
      ["Drive", "https://drive.google.com/"],
      ["Docs", "https://docs.google.com/"],
      ["Sheets", "https://sheets.google.com/"],
      ["Notion", "https://www.notion.so/"],
      ["Slack", "https://app.slack.com/"],
      ["GitHub", "https://github.com/"],
      ["Figma", "https://www.figma.com/"],
      ["Claude", "https://claude.ai/"],
      ["ChatGPT", "https://chatgpt.com/"],
      ["LinkedIn", "https://www.linkedin.com/"],
      ["Outlook", "https://outlook.office.com/"],
      ["Teams", "https://teams.microsoft.com/"],
      ["Zoom", "https://app.zoom.us/"],
      ["Canva", "https://www.canva.com/"],
      ["Trello", "https://trello.com/"],
      ["Google Meet", "https://meet.google.com/"],
      ["Gemini", "https://gemini.google.com/"],
      ["Perplexity", "https://www.perplexity.ai/"],
      ["Jira", "https://www.atlassian.com/software/jira"],
      ["Asana", "https://app.asana.com/"],
      ["Linear", "https://linear.app/"],
      ["Miro", "https://miro.com/"],
      ["Dropbox", "https://www.dropbox.com/"],
      ["Airtable", "https://airtable.com/"],
      ["ClickUp", "https://app.clickup.com/"],
      ["Google Keep", "https://keep.google.com/"],
      ["Microsoft 365", "https://www.office.com/"],
      ["Stack Overflow", "https://stackoverflow.com/"],
      ["Discord", "https://discord.com/app"],
      ["Todoist", "https://app.todoist.com/"]
    ]
  },

  "wallpapers": {
    "defaultClockTop": 14,
    "builtins": {
      "builtin": { "name": "Mountains", "bg": "assets/wallpaper.jpg", "fg": "assets/wallpaper-fg.webp", "thumb": "assets/wallpaper-thumb.jpg" },
      "dusk": { "name": "Dusk", "bg": "assets/wallpaper-dusk.jpg", "fg": "assets/wallpaper-dusk-fg.webp", "thumb": "assets/wallpaper-dusk-thumb.jpg", "clockTop": 20, "clockFade": 30 },
      "glen": { "name": "Glen", "bg": "assets/wallpaper-glen.jpg", "fg": "assets/wallpaper-glen-fg.webp", "thumb": "assets/wallpaper-glen-thumb.jpg", "clockTop": 13.5, "clockFade": 20 },
      "mist": { "name": "Mist", "bg": "assets/wallpaper-mist.jpg", "fg": "assets/wallpaper-mist-fg.webp", "thumb": "assets/wallpaper-mist-thumb.jpg", "clockTop": 10, "clockFade": 20 }
    }
  },

  "widgets": {
    "sizes": [["2x2", "2×2"], ["2x4", "2×4"], ["4x2", "4×2"], ["4x4", "4×4"]],
    "laptopWidth": 1600,
    "laptopCols": 14,
    "maxCities": 4,
    "order": ["todo", "worldclock", "folder", "pinterest", "connect", "pomodoro", "notes", "capture", "calendar", "agenda", "github", "forecast", "gitlab", "jira", "gaccounts", "totp", "weblink", "calc", "countdown", "stopwatch"],
    "hidden": []
  },

  "update": {
    "repo": "rahul-codes-insta/better-tab",
    "releaseZip": "BetterTab.zip",
    "checkEveryHours": 24
  },

  "weather": {
    "forecastUrl": "https://api.open-meteo.com/v1/forecast",
    "geocodeUrl": "https://geocoding-api.open-meteo.com/v1/search"
  },

  "depthEngine": {
    "modelUrl": "https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model_quantized.onnx",
    "modelSizeMb": 27,
    "cache": "bettertab-engine-v2"
  },

  "gmail": {
    "feed": "https://mail.google.com/mail/u/{u}/feed/atom",
    "timeoutMs": 8000,
    "maxAccounts": 10,
    "emptyGap": 2,
    "recheckMs": 60000,
    "filterRule": {
      "id": 1,
      "urlFilter": "|https://mail.google.com/mail/u/*/feed/atom",
      "resourceTypes": ["xmlhttprequest", "other"]
    },
    "services": [
      { "id": "gmail", "label": "Gmail", "url": "https://mail.google.com/mail/u/{u}/#inbox" },
      { "id": "drive", "label": "Drive", "url": "https://drive.google.com/drive/u/{u}/my-drive" },
      { "id": "account", "label": "Google", "url": "https://myaccount.google.com/u/{u}/" },
      { "id": "calendar", "label": "Calendar", "url": "https://calendar.google.com/calendar/u/{u}/r" }
    ]
  },

  "limits": {
    "iconTtlDays": 30,
    "maxModes": 5
  }
};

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
