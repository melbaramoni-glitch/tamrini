/* ============================================================
   session.js · the workout player
   ------------------------------------------------------------
   One-handed by design: the current exercise fills the screen,
   one big button logs a set, the rest timer takes over the
   bottom of the screen, and the screen is kept awake where the
   browser allows it. Everything is persisted as it happens, so
   closing the app mid-workout loses nothing.
   ============================================================ */

import { store } from './store.js';
import { SESSIONS, currentWeek, targetFor, restFor, cueFor } from './programme.js';
import { $, icon, esc, mmss, clockTime, toast, beep, haptic, todayKey, minutesSince } from './ui.js';

const RING_R = 88;
const RING_C = 2 * Math.PI * RING_R;

let restTimer = null;
let restLeft = 0;
let restTotal = 0;
let elapsedTimer = null;
let wakeLock = null;

/* ---- state helpers ------------------------------------------ */

function active() {
  return store.state.active;
}

function ensureActive(key) {
  const a = active();
  if (a && a.sessionKey === key) return a;
  const fresh = { sessionKey: key, date: todayKey(), startedAt: Date.now(), cursor: 0, sets: {} };
  store.update((s) => { s.active = fresh; });
  return fresh;
}

function patchActive(fn) {
  store.update((s) => { if (s.active) fn(s.active); });
}

function week() {
  return currentWeek(store.state.programmeStart);
}

function doneSets(ex) {
  const a = active();
  return (a && a.sets[ex.id]) || 0;
}

function exerciseDone(ex) {
  return doneSets(ex) >= targetFor(ex, week()).sets;
}

function firstOpenIndex(session) {
  const i = session.exercises.findIndex((ex) => !exerciseDone(ex));
  return i === -1 ? session.exercises.length - 1 : i;
}

function completedCount(session) {
  return session.exercises.filter((ex) => doneSets(ex) > 0).length;
}

/* ---- rendering ---------------------------------------------- */

function dots(session, cursor) {
  return session.exercises.map((ex, i) => {
    const done = exerciseDone(ex);
    const current = i === cursor;
    return `<button class="ex-dot${done ? ' ex-dot--done' : ''}${current ? ' ex-dot--now' : ''}"
      data-act="jump" data-i="${i}" aria-label="تمرين ${i + 1}: ${esc(ex.name)}"
      aria-current="${current}">${done ? icon('check') : i + 1}</button>`;
  }).join('');
}

function exerciseCard(session, cursor) {
  const ex = session.exercises[cursor];
  const w = week();
  const t = targetFor(ex, w);
  const rest = restFor(ex, w);
  const got = doneSets(ex);
  const cue = cueFor(ex, w);
  const isLast = cursor === session.exercises.length - 1;
  const single = t.sets <= 1;                 // warm-up / cool-down: one tap, no set counting
  const stepLabel = single
    ? `تمرين ${cursor + 1} من ${session.exercises.length}`
    : `تمرين ${cursor + 1} من ${session.exercises.length} · سِت ${Math.min(got + 1, t.sets)} من ${t.sets}`;
  const actionLabel = single
    ? (ex.kind === 'cooldown' ? 'خلصت التبريد' : 'خلصت التسخين')
    : (got >= t.sets ? 'سِت زيادة' : 'خلصت السِت');

  return `<section class="ex">
    <div class="ex__head">
      <div>
        <div class="ex__step">${stepLabel}</div>
        <h2 class="ex__name">${esc(ex.name)}</h2>
        <div class="ex__target">${esc(t.label)}</div>
      </div>
      ${single ? '' : `<span class="chip${got >= t.sets ? ' chip--success' : ''}">${got}/${t.sets}</span>`}
    </div>
    <p class="ex__how">${esc(ex.how)}</p>
    ${cue ? `<div class="ex__cue">${icon('pulse')} ${esc(cue)}</div>` : ''}
    ${single ? '' : `<div class="ex__sets" aria-label="السِتات">${Array.from({ length: t.sets }, (_, i) =>
      `<span class="pip${i < got ? ' pip--done' : (i === got ? ' pip--now' : '')}"></span>`).join('')}</div>`}
    <div class="ex__actions">
      <button class="btn btn--primary btn--lg" data-act="set">
        ${icon('check')} ${actionLabel}
      </button>
      <button class="btn btn--ghost" data-act="skip">${isLast ? 'خلاص' : 'عدّي'}</button>
    </div>
    ${!single && rest > 0 ? `<div class="ex__rest">راحة ${rest} ثانية بين السِتات</div>` : ''}
  </section>`;
}

/* ---- rest timer --------------------------------------------- */

function paintRing() {
  const bar = $('#rest-bar');
  const label = $('#rest-time');
  if (!bar || !label) return;
  label.textContent = mmss(restLeft * 1000);
  const pct = restTotal > 0 ? Math.max(0, restLeft / restTotal) : 0;
  bar.style.strokeDasharray = String(RING_C);
  bar.style.strokeDashoffset = String(RING_C * (1 - pct));
  const ring = $('#rest-ring');
  if (ring) ring.classList.toggle('ring--done', restLeft <= 0);
}

function openRest(seconds, nextLabel) {
  const sheet = $('#rest-sheet');
  const scrim = $('#scrim');
  if (!sheet || !seconds) return;
  restTotal = seconds;
  restLeft = seconds;
  const next = $('#rest-next');
  if (next) next.innerHTML = nextLabel ? `بعدها: <b>${esc(nextLabel)}</b>` : 'خلصت التمارين 👌';
  paintRing();
  sheet.dataset.open = 'true';
  scrim.dataset.open = 'true';
  clearInterval(restTimer);
  restTimer = setInterval(() => {
    restLeft -= 1;
    paintRing();
    if (restLeft <= 0) endRest(true);
  }, 1000);
}

function endRest(sound) {
  clearInterval(restTimer);
  restTimer = null;
  const sheet = $('#rest-sheet');
  const scrim = $('#scrim');
  if (sheet) sheet.dataset.open = 'false';
  if (scrim) scrim.dataset.open = 'false';
  if (sound) {
    beep(2);
    haptic([30, 60, 30]);
    toast('الراحة خلصت — يلا السِت اللي بعده');
  }
}

function addRest(seconds) {
  if (!restTimer) { openRest(seconds, null); return; }
  restLeft += seconds;
  restTotal = Math.max(restTotal, restLeft);
  paintRing();
}

/* ---- screen wake -------------------------------------------- */

async function keepAwake() {
  if (!('wakeLock' in navigator)) return 'unsupported';
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
    return 'ok';
  } catch {
    return 'denied';
  }
}

function releaseWake() {
  try { wakeLock?.release(); } catch { /* already gone */ }
  wakeLock = null;
}

/* ---- view ---------------------------------------------------- */

export const sessionView = {
  name: 'session',
  key: 'A',

  render(key) {
    const sessionKey = key || active()?.sessionKey || 'A';
    const session = SESSIONS[sessionKey] || SESSIONS.A;
    this.key = sessionKey;
    const a = ensureActive(sessionKey);
    const cursor = Math.min(a.cursor || 0, session.exercises.length - 1);
    const w = week();
    const total = session.exercises.length;
    const pct = Math.round((completedCount(session) / total) * 100);

    return `<div class="view player">
      <header class="player__bar">
        <button class="icon-btn" data-act="close" aria-label="اقفل التمرين">${icon('close')}</button>
        <div class="player__meta">
          <div class="player__title">${esc(session.name)}</div>
          <div class="player__sub">الأسبوع ${w} · ${completedCount(session)} من ${total} تمرين</div>
        </div>
        <div class="timer-chip num" id="elapsed">${clockTime(Date.now() - (a.startedAt || Date.now()))}</div>
      </header>
      <div class="bar bar--accent"><i style="width:${pct}%"></i></div>
      <nav class="ex-rail" aria-label="تمارين التمرين">${dots(session, cursor)}</nav>
      ${exerciseCard(session, cursor)}
      <button class="btn btn--success btn--block" data-act="finish">${icon('check')} خلصت التمرين</button>
      <p class="tiny faint" style="text-align:center" id="wake-note"></p>
    </div>`;
  },

  async mount() {
    const a = active();
    if (a) {
      clearInterval(elapsedTimer);
      elapsedTimer = setInterval(() => {
        const node = $('#elapsed');
        if (node && active()) node.textContent = clockTime(Date.now() - (active().startedAt || Date.now()));
      }, 1000);
    }
    const wake = await keepAwake();
    const note = $('#wake-note');
    if (note) {
      note.textContent = wake === 'ok'
        ? 'الشاشة مش هتقفل طول التمرين'
        : 'متصفحك مش بيسمح نثبت الشاشة — ممكن تقفل لوحدها، بس التمرين محفوظ';
    }
    document.addEventListener('visibilitychange', this._vis = async () => {
      if (document.visibilityState === 'visible' && !wakeLock) await keepAwake();
    });
  },

  unmount() {
    clearInterval(elapsedTimer);
    elapsedTimer = null;
    if (this._vis) document.removeEventListener('visibilitychange', this._vis);
    releaseWake();
    endRest(false);
  },

  action(act, el) {
    const session = SESSIONS[this.key] || SESSIONS.A;
    const a = ensureActive(this.key);
    const cursor = Math.min(a.cursor || 0, session.exercises.length - 1);

    if (act === 'set') {
      const ex = session.exercises[cursor];
      const t = targetFor(ex, week());
      const next = (doneSets(ex) || 0) + 1;
      patchActive((s) => { s.sets[ex.id] = next; });
      haptic(15);
      const finished = next >= t.sets;
      let label = '';
      if (finished) {
        const nextIndex = session.exercises.findIndex((e, i) => i > cursor && !exerciseDone(e));
        if (nextIndex !== -1) {
          patchActive((s) => { s.cursor = nextIndex; });
          label = session.exercises[nextIndex].name;
        } else if (cursor < session.exercises.length - 1) {
          patchActive((s) => { s.cursor = cursor + 1; });
          label = session.exercises[cursor + 1].name;
        }
      } else {
        label = `${ex.name} — سِت ${next + 1}`;
      }
      const rest = restFor(ex, week());
      rerender();
      if (rest > 0) openRest(rest, label);
      if (finished && !label) toast('خلصت التمارين كلها — اضغط "خلصت التمرين"');
      return true;
    }

    if (act === 'skip') {
      const nextIndex = session.exercises.findIndex((e, i) => i > cursor);
      if (nextIndex === -1) { toast('ده آخر تمرين في التمرين'); return true; }
      patchActive((s) => { s.cursor = nextIndex; });
      rerender();
      return true;
    }

    if (act === 'jump') {
      patchActive((s) => { s.cursor = Number(el.dataset.i) || 0; });
      rerender();
      return true;
    }

    if (act === 'finish') return finish(session);

    if (act === 'close') {
      const any = Object.keys(a.sets || {}).length > 0;
      if (any && !confirm('تسيب التمرين؟ اللي عملته محفوظ وهتلاقيه لما ترجع.')) return true;
      location.hash = '#/today';
      return true;
    }

    if (act === 'rest-skip') { endRest(false); return true; }
    if (act === 'rest-add') { addRest(20); return true; }
    return false;
  }
};

/* ---- actions ------------------------------------------------ */

function finish(session) {
  const a = active();
  if (!a) return true;
  const count = completedCount(session);
  if (count === 0) { toast('لسه مفيش تمرين مسجل', { warn: true }); return true; }
  const minutes = Math.max(1, minutesSince(Date.now() - (a.startedAt || Date.now())));
  const total = session.exercises.length;
  const partial = count < total;

  store.update((s) => {
    s.sessions[a.date] = {
      sessionKey: a.sessionKey,
      sets: { ...a.sets },
      exercises: count,
      minutes,
      finishedAt: new Date().toISOString(),
      partial
    };
    s.active = null;
  });
  beep(3);
  haptic([20, 40, 20]);
  toast(partial ? `سجلنا ${count} من ${total} — ${minutes} دقيقة. مش مشكلة، كمّل بعدين` : `تمام! ${session.name} خلص — ${minutes} دقيقة`);
  location.hash = '#/today';
  return true;
}

/* Re-render just the player, keeping the rest sheet untouched. */
function rerender() {
  const host = $('#view');
  if (!host) return;
  const a = active();
  if (!a) return;
  host.innerHTML = sessionView.render(a.sessionKey);
}
