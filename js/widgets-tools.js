// Tool widgets: Calculator, Countdown and Stopwatch.
//
// Small, private and offline — no network, no accounts, everything saved in widget data like
// every other widget. Registered into WIDGET_TYPES by js/widgets.js (Object.assign), so they
// appear in the + menu automatically; the order there comes from config.json (widgets.order).
//
// Contract (see the header of js/widgets.js): name, description, icon, create() → initial data,
// mount(body, widget, api), optional size / sizes / theme / chips / settings.
import { uiConfirm } from './ui-dialog.js';

const I = {
  calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5v3.5M8.5 19h3.5"/></svg>',
  days: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M12 12.2l1.3 2.6 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z" fill="currentColor" stroke="none"/></svg>',
  sw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 1.6M9.5 2.5h5M12 2.5v3.5M18.8 6.8l1.4-1.4"/></svg>',
};

const pad = (n, w = 2) => String(n).padStart(w, '0');
const uid = () => Math.random().toString(36).slice(2, 10);

export const toolWidgets = {
  /* ---------------- calculator ---------------- */

  calc: {
    name: 'Calculator',
    description: 'Four functions on your new tab. With a button focused, just type the numbers.',
    icon: I.calc,
    hideName: true, // the display says what it is
    theme: {}, // its own look ("Default"): light, like a pocket calculator
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({}),
    mount(body, w, api) {
      const d = w.data;
      // Everything is JSON-safe so the state survives a tab reload: current display, the
      // number waiting behind a pending operator, the operator itself, and "next digit starts fresh".
      let cur = typeof d.v === 'string' ? d.v : '0';
      let acc = typeof d.a === 'number' ? d.a : null;
      let op = typeof d.o === 'string' ? d.o : null;
      let fresh = d.fresh !== false;

      body.innerHTML = `
        <div class="cl">
          <div class="cl-display" aria-live="polite" aria-label="Display">0</div>
          <div class="cl-keys">
            <button type="button" class="cl-fn" data-k="C">C</button>
            <button type="button" class="cl-fn" data-k="±">±</button>
            <button type="button" class="cl-fn" data-k="%">%</button>
            <button type="button" class="cl-op" data-k="÷">÷</button>
            <button type="button" data-k="7">7</button>
            <button type="button" data-k="8">8</button>
            <button type="button" data-k="9">9</button>
            <button type="button" class="cl-op" data-k="×">×</button>
            <button type="button" data-k="4">4</button>
            <button type="button" data-k="5">5</button>
            <button type="button" data-k="6">6</button>
            <button type="button" class="cl-op" data-k="−">−</button>
            <button type="button" data-k="1">1</button>
            <button type="button" data-k="2">2</button>
            <button type="button" data-k="3">3</button>
            <button type="button" class="cl-op" data-k="+">+</button>
            <button type="button" class="cl-zero" data-k="0">0</button>
            <button type="button" data-k=".">.</button>
            <button type="button" class="cl-eq" data-k="=">=</button>
          </div>
        </div>`;
      const display = body.querySelector('.cl-display');
      const keys = body.querySelector('.cl-keys');

      const num = () => { const n = Number(cur); return Number.isFinite(n) ? n : NaN; };
      function fmt(n) {
        if (!Number.isFinite(n)) return 'Error';
        if (n === 0) return '0';
        const abs = Math.abs(n);
        if (abs >= 1e12 || abs < 1e-9) return n.toExponential(6).replace(/\.?0+e/, 'e');
        // 12 significant digits keeps the display tidy without losing what was typed.
        const s = String(Number(n.toPrecision(12)));
        return s.length > 12 ? Number(n.toPrecision(9)).toString() : s;
      }
      function paint() {
        display.textContent = cur;
        display.classList.toggle('cl-err', cur === 'Error');
        // C shows AC while everything is already clear.
        keys.querySelector('[data-k="C"]').textContent = (cur === '0' && acc === null && !op) ? 'AC' : 'C';
      }
      function persist() {
        d.v = cur; d.a = acc; d.o = op; d.fresh = fresh;
        api.save();
      }
      function apply(a, b, o) {
        if (o === '+') return a + b;
        if (o === '−') return a - b;
        if (o === '×') return a * b;
        if (o === '÷') return b === 0 ? NaN : a / b;
        return b;
      }
      function press(k) {
        if (/^[0-9]$/.test(k)) {
          if (fresh || cur === 'Error') { cur = k; fresh = false; }
          else if (cur.replace(/[-.]/g, '').length < 12) cur = cur === '0' ? k : cur + k;
        } else if (k === '.') {
          if (fresh || cur === 'Error') { cur = '0.'; fresh = false; }
          else if (!cur.includes('.')) cur += '.';
        } else if (k === 'C') {
          cur = '0'; acc = null; op = null; fresh = true;
        } else if (k === '±') {
          if (cur !== '0' && cur !== 'Error') cur = cur.startsWith('-') ? cur.slice(1) : '-' + cur;
        } else if (k === '%') {
          if (cur !== 'Error') cur = fmt(num() / 100);
          fresh = true;
        } else if (k === '+' || k === '−' || k === '×' || k === '÷') {
          if (cur !== 'Error') {
            const b = num();
            if (acc !== null && op && !fresh) { acc = apply(acc, b, op); cur = fmt(acc); }
            else acc = b;
            op = k; fresh = true;
          }
        } else if (k === '=') {
          if (cur !== 'Error' && acc !== null && op) {
            cur = fmt(apply(acc, num(), op));
            acc = null; op = null; fresh = true;
          }
        }
        persist();
        paint();
      }

      keys.addEventListener('click', (e) => {
        const k = e.target.closest('button')?.dataset.k;
        if (k) press(k);
      });
      // Typing works once a button in the widget has focus, so "start typing anywhere"
      // still belongs to the search bar until you click the calculator first.
      body.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const k = { '*': '×', '/': '÷', '-': '−', '=': '=' }[e.key] || e.key;
        if (k === 'Enter') {
          e.preventDefault(); // Enter always evaluates, wherever the focus sits
          press('=');
          return;
        }
        if (k === 'Escape') { e.preventDefault(); press('C'); return; }
        if (!/^[0-9.]$|^[+−×÷%]$/.test(k)) return;
        e.preventDefault();
        press(k);
        keys.querySelector(`[data-k="${k}"]`)?.focus(); // the press is visible on the button
      });

      paint();
      api.setCount('');
    },
    settings: () => [
      { note: 'Keyboard: click a button first, then type digits and + − × ÷ % (Enter or = evaluates, Esc clears).' },
    ],
  },

  /* ---------------- countdown ---------------- */

  countdown: {
    name: 'Countdown',
    description: 'Days until birthdays, trips and deadlines. Tick a date to repeat it every year.',
    icon: I.days,
    hideName: true, // the rows say what they are
    theme: {}, // its own look ("Default"): white, like a paper calendar
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ events: [] }),
    mount(body, w, api) {
      const d = w.data;
      const events = () => (d.events = d.events || []);
      const startOfDay = (t) => { const x = new Date(t); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); };
      const TODAY = () => startOfDay(Date.now());
      const dayKeyOf = (x) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
      const parseDay = (s) => { const [y, m, dd] = String(s || '').split('-').map(Number); return y && m && dd ? new Date(y, m - 1, dd) : null; };
      const fmtDate = (x) => x.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
      // Days from today until the event. A yearly event rolls forward to its next occurrence,
      // so a birthday always counts down instead of having gone past.
      function until(ev) {
        const day = parseDay(ev.date);
        if (!day) return null;
        if (ev.yearly) {
          const t = TODAY();
          let next = new Date(day.getFullYear(), day.getMonth(), day.getDate());
          while (next < t) next = new Date(next.getFullYear() + 1, next.getMonth(), next.getDate());
          return { date: next, days: Math.round((next - t) / 86400000) };
        }
        return { date: day, days: Math.round((day - TODAY()) / 86400000) };
      }

      body.innerHTML = `
        <div class="cd">
          <ul class="cd-list" aria-label="Countdowns"></ul>
          <div class="cd-empty" hidden><p>No countdowns yet.</p></div>
          <form class="cd-add" hidden>
            <input class="cd-in-name" type="text" maxlength="40" placeholder="Event" aria-label="Event name">
            <input class="cd-in-date" type="date" aria-label="Date">
            <button type="submit" class="cd-add-go" aria-label="Add countdown">+</button>
          </form>
        </div>
        <button type="button" class="cd-fab" aria-label="Add a countdown" title="Add a countdown">+</button>`;
      const list = body.querySelector('.cd-list');
      const empty = body.querySelector('.cd-empty');
      const form = body.querySelector('.cd-add');
      const nameIn = form.querySelector('.cd-in-name');
      const dateIn = form.querySelector('.cd-in-date');
      const fab = body.querySelector('.cd-fab');

      function visible() {
        // Upcoming first (nearest at the top), anything already past sinks to the bottom.
        return events()
          .map((ev) => ({ ev, when: until(ev) }))
          .filter((x) => x.when)
          .sort((a, b) => (a.when.days >= 0) - (b.when.days >= 0) || a.when.days - b.when.days);
      }

      function draw() {
        const rows = visible();
        list.innerHTML = '';
        for (const { ev, when } of rows) {
          const past = when.days < 0;
          const li = document.createElement('li');
          li.className = 'cd-item' + (past ? ' past' : '') + (when.days === 0 ? ' today' : '');
          li.innerHTML = '<b class="cd-num"></b><span class="cd-text"><b class="cd-name" title="Double-click to rename"></b><small class="cd-when"></small></span>'
            + '<button type="button" class="cd-year" aria-pressed="' + !!ev.yearly + '" aria-label="Repeat every year" title="Repeat every year">↻</button>'
            + '<button type="button" class="cd-del" aria-label="Remove" title="Remove">×</button>';
          const name = li.querySelector('.cd-name');
          name.textContent = ev.name;
          li.querySelector('.cd-num').textContent = when.days === 0 ? '0' : String(Math.abs(when.days));
          li.querySelector('.cd-when').textContent = when.days === 0
            ? `Today · ${fmtDate(when.date)}`
            : when.days > 0
              ? `in ${when.days} day${when.days === 1 ? '' : 's'} · ${fmtDate(when.date)}`
              : `${fmtDate(when.date)} · passed`;
          li.querySelector('.cd-year').addEventListener('click', () => {
            ev.yearly = !ev.yearly;
            api.save(); draw();
          });
          li.querySelector('.cd-del').addEventListener('click', () => {
            d.events = events().filter((x) => x !== ev);
            api.save(); draw();
          });
          name.addEventListener('dblclick', () => {
            name.contentEditable = 'true';
            name.spellcheck = false;
            name.focus();
            const sel = getSelection(); const range = document.createRange();
            range.selectNodeContents(name); sel.removeAllRanges(); sel.addRange(range);
          });
          name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
          name.addEventListener('blur', () => {
            name.contentEditable = 'false';
            const v = name.textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
            if (v && v !== ev.name) { ev.name = v; api.save(); }
            else name.textContent = ev.name;
            draw();
          });
          list.append(li);
        }
        const upcoming = rows.filter((x) => x.when.days >= 0).length;
        list.hidden = !rows.length;
        empty.hidden = !!rows.length;
        api.setCount(rows.length ? (upcoming ? `${upcoming} upcoming` : 'all past') : '');
      }

      function setAdding(on) {
        form.hidden = !on;
        fab.innerHTML = on ? '✓' : '+';
        fab.title = on ? 'Save countdown' : 'Add a countdown';
        fab.setAttribute('aria-label', fab.title);
        if (on) { dateIn.value = ''; nameIn.value = ''; nameIn.focus(); }
      }
      fab.addEventListener('click', () => setAdding(form.hidden));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameIn.value.trim().slice(0, 40);
        const date = dateIn.value;
        if (!name || !parseDay(date)) { nameIn.focus(); return; }
        events().push({ id: uid(), name, date });
        api.save();
        setAdding(false);
        draw();
      });

      draw();
      // A new day changes every "in N days" and flips "Today" over — redraw when it turns.
      let seen = dayKeyOf(new Date());
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        const now = dayKeyOf(new Date());
        if (now !== seen) { seen = now; draw(); }
      }, 30000);
    },
    settings: (w) => [
      { note: 'Double-click a name to rename it. ↻ repeats the date every year (birthdays).' },
      {
        actions: [
          {
            label: 'Clear all', danger: true, disabled: () => !(w.data.events || []).length,
            run: async () => {
              if (await uiConfirm({ title: 'Clear all countdowns?', message: 'Every countdown in this widget is removed.', confirmLabel: 'Clear', danger: true })) w.data.events = [];
            },
          },
        ],
      },
    ],
  },

  /* ---------------- stopwatch ---------------- */

  stopwatch: {
    name: 'Stopwatch',
    description: 'Counts up to the hundredth with laps, and keeps running when you switch tabs.',
    icon: I.sw,
    hideName: true, // the time says what it is
    theme: {}, // its own look ("Default"): solid dark, like Pomodoro
    size: '2x2',
    sizes: ['2x2', '2x4', '4x2', '4x4'],
    create: () => ({ run: { running: false, base: 0, at: 0 }, laps: [] }),
    mount(body, w, api) {
      const d = w.data;
      if (!d.run) d.run = { running: false, base: 0, at: 0 };
      d.laps = d.laps || [];
      const run = d.run;

      body.innerHTML = `
        <div class="sw">
          <div class="sw-time" aria-live="off">00:00.00</div>
          <ol class="sw-laps" aria-label="Laps"></ol>
          <div class="sw-btns">
            <button type="button" class="sw-btn sw-lap" disabled>Lap</button>
            <button type="button" class="sw-btn sw-go">Start</button>
            <button type="button" class="sw-btn sw-reset" disabled>Reset</button>
          </div>
        </div>`;
      const time = body.querySelector('.sw-time');
      const lapsEl = body.querySelector('.sw-laps');
      const go = body.querySelector('.sw-go');
      const lapBtn = body.querySelector('.sw-lap');
      const resetBtn = body.querySelector('.sw-reset');

      // Saved as base + started-at, so the clock keeps counting across reloads and tabs.
      const elapsed = () => run.base + (run.running ? Date.now() - run.at : 0);
      function fmt(ms) {
        const cs = Math.floor(ms / 10) % 100;
        const s = Math.floor(ms / 1000) % 60;
        const m = Math.floor(ms / 60000) % 60;
        const h = Math.floor(ms / 3600000);
        return (h ? `${h}:${pad(m)}` : `${pad(m)}`) + `:${pad(s)}.${pad(cs)}`;
      }
      function paint() {
        const ms = elapsed();
        time.textContent = fmt(ms);
        time.classList.toggle('running', run.running);
        go.textContent = run.running ? 'Pause' : (ms > 0 ? 'Resume' : 'Start');
        lapBtn.disabled = !run.running;
        resetBtn.disabled = ms <= 0 && !d.laps.length;
        lapsEl.hidden = !d.laps.length || d.showLaps === false;
        lapsEl.replaceChildren(...d.laps.map((lap, i) => {
          const li = document.createElement('li');
          li.className = 'sw-lap-row';
          const split = document.createElement('span');
          split.className = 'sw-lap-n';
          split.textContent = `Lap ${d.laps.length - i}`;
          const total = document.createElement('span');
          total.className = 'sw-lap-t';
          total.textContent = fmt(lap.t);
          const diff = document.createElement('span');
          diff.className = 'sw-lap-d';
          diff.textContent = lap.d == null ? '' : (lap.d >= 0 ? '+' : '−') + fmt(Math.abs(lap.d));
          li.append(split, total, diff);
          return li;
        }));
      }
      const persist = () => api.save();

      go.addEventListener('click', () => {
        if (run.running) { run.base = elapsed(); run.running = false; }
        else { run.at = Date.now(); run.running = true; }
        persist(); paint();
      });
      lapBtn.addEventListener('click', () => {
        if (!run.running) return;
        const t = elapsed();
        d.laps.unshift({ t, d: d.laps.length ? t - d.laps[0].t : null });
        persist(); paint();
      });
      resetBtn.addEventListener('click', () => {
        run.running = false; run.base = 0; run.at = 0;
        d.laps = [];
        persist(); paint();
      });

      // ~2.5 frames a second: the hundredths move, the storage doesn't (state is saved only
      // on Start/Pause/Lap/Reset — the running total is derived from the clock).
      const timer = setInterval(() => {
        if (!body.isConnected) return clearInterval(timer);
        if (run.running) paint();
      }, 40);
      paint();
      api.setCount('');
    },
    chips: (w) => [
      { label: 'Laps', title: 'The lap list (bigger sizes show it best)', get: () => w.data.showLaps !== false, set: (v) => { w.data.showLaps = v; } },
    ],
    settings: (w) => [
      { note: 'Lap splits show the gap since the previous lap. The clock keeps time while the tab is closed.' },
      {
        actions: [
          { label: 'Reset', disabled: () => !(w.data.run?.running || w.data.run?.base || (w.data.laps || []).length), run: () => { w.data.run = { running: false, base: 0, at: 0 }; w.data.laps = []; } },
        ],
      },
    ],
  },
};
