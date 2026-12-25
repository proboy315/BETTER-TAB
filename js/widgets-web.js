// Web widgets: an Authenticator (one-time codes, like totp.app) and a Web link
// (any site shown inside a widget at the size you pick).
//
// Registered into WIDGET_TYPES by js/widgets.js (Object.assign), so they appear in the +
// menu automatically; the order there comes from config.json (widgets.order).
// Contract (see the header of js/widgets.js): name, description, icon, create() → initial
// data, mount(body, widget, api), optional size / sizes / showName / settings.
import { parseTotpInput, decodeBase32, totpCode, secondsLeft, groupCode, PERIOD } from './totp.js';

const svg = (inner, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra} aria-hidden="true">${inner}</svg>`;
const I = {
  // a key inside a rounded shield: one-time codes
  totp: svg('<path d="M12 3.5l6.5 2.4v5.1c0 4.1-2.7 7.4-6.5 8.9-3.8-1.5-6.5-4.8-6.5-8.9V5.9z"/><path d="M9.8 12.2h4.4M12 12.2v2.6"/><circle cx="12" cy="10" r="1.1"/>'),
  // a globe: a site
  web: svg('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.5 5.2 3.5 8.5s-1.1 6.2-3.5 8.5c-2.4-2.3-3.5-5.2-3.5-8.5s1.1-6.2 3.5-8.5z"/>'),
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A link as typed → an absolute http(s) URL, or '' when it isn't one.
function webAddress(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}

export const webWidgets = {
  /* ---------------- authenticator (TOTP) ---------------- */
  totp: {
    name: 'Authenticator',
    description: 'Six-digit login codes, like totp.app. Paste a setup key once; tap the code to copy it.',
    icon: I.totp,
    hideName: true, // the account name above the code says what it is
    theme: {}, // its own look ("Default"): white card, dark code
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ issuer: '', secret: '' }),
    mount(body, w, api) {
      const d = w.data;
      const parsed = parseTotpInput(d.secret);
      body.innerHTML = '';
      const widget = body.closest('.widget');
      widget.classList.add('totp-widget');

      if (!d.secret) {
        body.innerHTML = '<div class="tp-empty"><p>Add the setup key from the site’s two-factor page.</p><button type="button" class="w-menu-btn">Add setup key</button></div>';
        body.querySelector('button').addEventListener('click', () => api.openSettings?.());
        return;
      }
      if (!parsed) {
        body.innerHTML = '<div class="tp-empty"><p class="tp-bad">That setup key isn’t valid. Open Settings and paste it again.</p></div>';
        return;
      }

      body.innerHTML = `
        <div class="tp">
          <div class="tp-issuer"></div>
          <button type="button" class="tp-code" title="Copy code" aria-label="Copy code"><span>------</span></button>
          <div class="tp-meta"><svg class="tp-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" pathLength="100"/><circle class="tp-arc" cx="18" cy="18" r="15.9" pathLength="100"/></svg><span class="tp-secs"></span></div>
        </div>`;
      const issuer = body.querySelector('.tp-issuer');
      const codeBtn = body.querySelector('.tp-code');
      const codeText = codeBtn.querySelector('span');
      const arc = body.querySelector('.tp-arc');
      const secs = body.querySelector('.tp-secs');
      issuer.textContent = d.issuer || parsed.issuer || 'Login code';

      let counter = -1, code = '', busy = false;
      let copiedTimer = null;
      const period = PERIOD;

      async function refreshCode(now) {
        const c = Math.floor(now / 1000 / period);
        if (c === counter || busy) return;
        busy = true;
        try {
          const next = await totpCode(parsed.secret, { time: now });
          counter = c; code = next;
          codeText.textContent = groupCode(code);
        } catch {
          codeText.textContent = 'Error';
        } finally { busy = false; }
      }

      let timer = null;
      function tick() {
        if (!body.isConnected) return clearInterval(timer);
        const now = Date.now();
        const left = secondsLeft(now, period);
        secs.textContent = `${left}s`;
        arc.style.strokeDasharray = `${(left / period) * 100} 100`;
        arc.classList.toggle('tp-low', left <= 5);
        refreshCode(now);
      }

      codeBtn.addEventListener('click', async () => {
        if (!code) return;
        try {
          await navigator.clipboard.writeText(code);
          issuer.textContent = 'Copied';
        } catch {
          issuer.textContent = 'Copy failed';
        }
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => { issuer.textContent = d.issuer || parsed.issuer || 'Login code'; }, 1200);
      });

      tick();
      timer = setInterval(tick, 1000);
    },
    settings: (w) => [
      { label: 'Account', hint: 'Shown above the code, e.g. GitHub', text: true, max: 40, placeholder: 'Name', get: () => w.data.issuer || '', set: (v) => { w.data.issuer = v; } },
      {
        label: 'Setup key',
        hint: 'The key from the site’s two-factor page. An otpauth:// link works too.',
        text: true, max: 600, placeholder: 'JBSW Y3DP EHPK 3PXP',
        get: () => w.data.secret || '',
        set: (v) => {
          const p = parseTotpInput(v);
          if (!p) { w.data.secret = String(v || '').trim(); return; } // kept, so the widget can say it isn't valid
          w.data.secret = p.secret;
          if (p.issuer && !w.data.issuer) w.data.issuer = p.issuer;
        },
      },
    ],
  },

  /* ---------------- web link ---------------- */
  weblink: {
    name: 'Web link',
    description: 'Any website inside a widget, at the size you pick. Sites that refuse to be shown here open with the button.',
    icon: I.web,
    showName: true, // the title you give it
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ title: '', url: '' }),
    mount(body, w, api) {
      const d = w.data;
      const href = webAddress(d.url);
      body.innerHTML = '';
      body.closest('.widget')?.classList.add('weblink-widget');
      if (!href) {
        body.innerHTML = '<div class="tp-empty"><p>Add a link to show a site here.</p><button type="button" class="w-menu-btn">Add link</button></div>';
        body.querySelector('button').addEventListener('click', () => api.openSettings?.());
        return;
      }
      body.innerHTML = `<iframe class="wl-frame" title="${esc(d.title || 'Web link')}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`
        + `<a class="wl-open" href="${esc(href)}" target="_blank" rel="noopener" title="Open in a new tab">Open ↗</a>`;
      body.querySelector('iframe').src = href;
    },
    settings: (w) => [
      { label: 'Title', hint: 'Shown in the widget header', text: true, max: 32, placeholder: 'Name', get: () => w.data.title || '', set: (v) => { w.data.title = v; } },
      {
        label: 'Link',
        hint: 'Any address, e.g. example.com. Some sites only open in a new tab.',
        text: true, max: 500, placeholder: 'https://',
        get: () => w.data.url || '',
        set: (v) => { w.data.url = webAddress(v) || String(v || '').trim(); },
      },
    ],
  },
};
