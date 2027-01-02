/* ============================================================
   app.js · boot, hash router, one delegated click handler
   ============================================================ */

import { store } from './store.js?v=5';
import { todayView, prayerView, progressView } from './views.js?v=5';
import { sessionView } from './session.js?v=5';
import { formView } from './camera.js?v=5';
import { historyView, summaryView, routinesView } from './trackerViews.js?v=5';
import { loadTimings } from './prayer.js?v=5';
import { $, $$, beginRest, endRest, addRest, restRemaining } from './ui.js?v=5';

const routes = {
  today: todayView, history: historyView, progress: progressView, prayer: prayerView,
  session: sessionView, summary: summaryView, routines: routinesView, form: formView
};
let current = null;
let currentName = '';

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [name, param] = raw.split('/');
  return routes[name] ? { name, param } : { name: 'today', param: null };
}

function paintTabs(name) {
  $$('.tab').forEach((tab) => {
    const on = tab.dataset.tab === name;
    if (on) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
  });
}

export function render({ scroll = true } = {}) {
  const { name, param } = parseRoute();
  const next = routes[name];

  if (current && current !== next) current.unmount?.();
  current = next;
  currentName = name;
  current.key = param || current.key;

  const host = $('#view');
  try {
    host.innerHTML = current.render(param);
    current.mount?.(param);
  } catch (err) {
    console.error('render failed', err);
    host.innerHTML = `<div class="view"><div class="card"><div class="h2">حصلت مشكلة في الشاشة دي</div>
      <p class="muted tiny" style="margin-top:var(--space-3)">اقفل التطبيق وافتحه تاني. تقدمك محفوظ.</p></div></div>`;
  }

  const immersive = name === 'session' || name === 'form';
  document.body.classList.toggle('in-session', immersive);
  $('#app').classList.toggle('app--session', immersive);
  paintTabs(name);
  if (scroll) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ---- events ------------------------------------------------- */
document.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  if (act === 'tab') {
    location.hash = `#/${el.dataset.tab}`;
    return;
  }
  if (act === 'rest-add') { addRest(20); return; }
  if (act === 'rest-skip') { endRest(); return; }
  if (current?.action && await current.action(act, el)) return;
});

// keyboard access for the reminder switch
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const el = event.target.closest('[data-act]');
  if (!el || el.tagName === 'BUTTON') return;
  event.preventDefault();
  el.click();
});

window.addEventListener('hashchange', () => render());
window.addEventListener('tamrini:rerender', () => render({ scroll: false }));

document.addEventListener('input', (event) => {
  const el = event.target.closest('input, textarea');
  if (!el) return;
  current?.input?.(el);
});

/* one clock for every countdown on screen */
setInterval(() => { current?.tick?.(); }, 1000);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    current?.tick?.();
    if (currentName !== 'session') render({ scroll: false });
  }
});

/* ---- boot ---------------------------------------------------- */
render();
const restLeft = store.state.active?.restEndsAt;
if (restLeft && restLeft > Date.now()) beginRest(1, restLeft);
loadTimings().then((result) => {
  if (!result.timings) return;
  if (currentName !== 'session') render({ scroll: false });
});

// ask the browser once to keep his training history instead of evicting it
if (!store.state.settings.persistAsked) {
  store.update((st) => { st.settings.persistAsked = true; });
  store.persist().catch(() => { /* older browsers: the data still saves, just not pinned */ });
}

if ('serviceWorker' in navigator) {
  let reloading = false;
  // a new build taking over mid-visit would otherwise leave this tab on the old files
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is a bonus, not a requirement */ });
  });
}

// expose for debugging in the console, not used by the UI
window.__tamrini = { store };
