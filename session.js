/* ============================================================
   session.js · the workout screen (Logr's "log" screen)
   ------------------------------------------------------------
   Header: day, big timer, finish. Two stat tiles: sets and
   volume. Then one card per exercise with a set table, exactly
   the shape Logr uses, adapted to Arabic and to his plan.
   Every set is written to the store the moment it is checked,
   so an interrupted workout resumes where it stopped.
   ============================================================ */

import { store } from './store.js?v=5';
import { SESSIONS, currentWeek, targetFor, restFor, cueFor } from './programme.js?v=5';
import { routineOf, prescription } from './routines.js?v=5';
import { bestByExercise, lastSetsFor, e1rm, fmtWeight, setVolume, compact } from './tracker.js?v=5';
import { $, $$, icon, esc, clockTime, toast, beep, haptic, todayKey, minutesSince } from './ui.js?v=5';
import { beginRest, endRest } from './ui.js?v=5';
import { searchLibrary, exerciseById, muscleName, MUSCLE_ORDER } from './library.js?v=5';

let tickTimer = null;

/* ---- state -------------------------------------------------- */

function routine() {
  const id = store.state.active?.routineId || store.state.routines.active || 'home';
  return routineOf(id);
}

/** The day being trained, from the active session. */
function day() {
  const r = routine();
  const a = store.state.active;
  if (!r.days.length) {
    return { id: a?.dayId || 'A', name: a?.dayName || 'تمرين', exercises: [] };
  }
  const idx = Math.min(a?.dayIndex ?? 0, r.days.length - 1);
  return r.days[idx] || r.days[0];
}

const HOME_MUSCLE = {
  'a-warm': 'cardio', 'a-squat': 'legs', 'a-bench': 'chest', 'a-row': 'back',
  'a-lunge': 'legs', 'a-raise': 'shoulders', 'a-plank': 'core',
  'b-warm': 'cardio', 'b-run': 'cardio', 'b-squat': 'legs', 'b-push': 'chest', 'b-bridge': 'legs', 'b-cool': 'cardio',
  'c-warm': 'cardio', 'c-rdl': 'legs', 'c-press': 'shoulders', 'c-goblet': 'legs', 'c-crunch': 'core', 'c-side': 'core'
};

function baseExercises() {
  const r = routine();
  if (r.id === 'home') {
    const key = store.state.active?.dayId || 'A';
    return (SESSIONS[key] || SESSIONS.A).exercises.map((e) => ({
      id: e.id, name: e.name,
      muscle: HOME_MUSCLE[e.id] || (e.kind === 'cardio' ? 'cardio' : (e.name.includes('بطن') ? 'core' : 'legs')),
      sets: targetFor(e, currentWeek(store.state.programmeStart)).sets,
      reps: targetFor(e, currentWeek(store.state.programmeStart)).reps,
      rest: restFor(e, currentWeek(store.state.programmeStart)),
      unit: e.unit, cue: cueFor(e, currentWeek(store.state.programmeStart)), kind: e.kind
    }));
  }
  return day().exercises;
}

/** Which routine day the edits belong to. */
function editKey() {
  const r = routine();
  const a = store.state.active;
  return `${r.id}:${a?.dayIndex ?? 0}`;
}

/** The day's own exercises, plus what he added, minus what he dropped. */
function exercisesOf() {
  const base = baseExercises();
  const edits = store.state.routines.edits?.[editKey()] || {};
  const removed = new Set(edits.remove || []);
  const kept = base.filter((x) => !removed.has(x.id));
  const added = (edits.add || []).map((id) => exerciseById(id)).filter(Boolean);
  const extras = (store.state.active?.extra || []).map((id) => exerciseById(id)).filter(Boolean);
  const seen = new Set();
  return [...kept, ...added, ...extras]
    .filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)))
    .map((x) => (x.cue ? x : { ...x, cue: x.equipment || '' }));
}

function rxFor(ex) {
  const r = routine();
  if (r.id === 'home') {
    return { sets: ex.sets, reps: ex.reps, repsList: null, weightHint: 0, label: `${ex.sets} × ${ex.reps} ${ex.unit || 'عدة'}` };
  }
  return prescription(ex, { week: currentWeek(store.state.programmeStart), tm: store.state.routines.tm });
}

function rowsFor(ex, rx) {
  const a = store.state.active;
  const stored = a?.entries?.[ex.id];
  if (stored && stored.length) return stored;
  const last = lastSetsFor(store.state.logs, ex.id, rx.sets);
  return Array.from({ length: rx.sets }, (_, i) => {
    const prev = last[i] || last[last.length - 1];
    return {
      reps: prev ? prev.reps : (rx.repsList ? rx.repsList[i] : rx.reps),
      weight: prev ? prev.weight : (rx.weightHint || 0),
      rpe: null, note: '', done: false, details: false
    };
  });
}

function patchActive(fn) {
  store.update((s) => { if (s.active) fn(s.active); });
}

function ensureActive() {
  const state = store.state;
  // a session started by an older build may not carry the fields we need
  const live = state.active;
  if (live && live.routineId && live.entries && live.startedAt && live.dayId) return live;
  if (live) store.update((s) => { s.active = null; });
  const r = routineOf(state.routines.active || 'home');
  const idx = 0;
  const fresh = {
    routineId: r.id, dayIndex: idx, dayId: r.id === 'home' ? 'A' : r.days[idx].id,
    dayName: r.id === 'home' ? SESSIONS.A.name : r.days[idx].name,
    date: todayKey(), startedAt: Date.now(), paused: 0, entries: {}, restEndsAt: 0
  };
  store.update((s) => { s.active = fresh; });
  return fresh;
}

export function startSession({ routineId, dayIndex } = {}) {
  const r = routineOf(routineId || store.state.routines.active || 'home');
  let idx = typeof dayIndex === 'number' ? dayIndex : 0;
  if (typeof dayIndex !== 'number' && r.id !== 'home') {
    const last = store.state.lastDay?.[r.id];
    idx = typeof last === 'number' ? (last + 1) % r.days.length : 0;
  }
  if (r.id === 'home' && typeof dayIndex !== 'number') {
    const d = new Date().getDay();
    idx = r.schedule?.[d] ?? 0;
  }
  const d = r.days[idx];
  store.update((s) => {
    s.active = {
      routineId: r.id, dayIndex: idx,
      dayId: r.id === 'home' ? ['A', 'B', 'C'][idx] || 'A' : d.id,
      dayName: r.id === 'home' ? (SESSIONS[['A', 'B', 'C'][idx]] || SESSIONS.A).name : d.name,
      date: todayKey(), startedAt: Date.now(), paused: 0, entries: {}, restEndsAt: 0
    };
  });
  location.hash = '#/session';
}

/* ---- rendering ---------------------------------------------- */

function setRow(ex, row, i, rx) {
  const unit = rx.weightHint || row.weight ? 'كجم' : 'كجم';
  return `<div class="set-row${row.done ? ' set-row--done' : ''}">
    <span class="set-n">${i + 1}</span>
    <label class="set-cell">
      <input type="number" inputmode="numeric" min="0" step="1" value="${esc(row.reps)}"
        data-field="reps" data-ex="${esc(ex.id)}" data-i="${i}" aria-label="عدة السِت ${i + 1}">
    </label>
    <label class="set-cell">
      <input type="number" inputmode="decimal" min="0" step="2.5" value="${row.weight ? esc(fmtWeight(row.weight)) : ''}" placeholder="BW"
        data-field="weight" data-ex="${esc(ex.id)}" data-i="${i}" aria-label="وزن السِت ${i + 1}">
    </label>
    <button class="set-check${row.done ? ' is-done' : ''}" data-act="toggle-set" data-ex="${esc(ex.id)}" data-i="${i}"
      aria-label="${row.done ? 'الغِ السِت' : 'سجّل السِت'}">${icon('check')}</button>
    <button class="set-more" data-act="row-details" data-ex="${esc(ex.id)}" data-i="${i}" aria-label="تفاصيل السِت">⋯</button>
  </div>
  ${row.details ? `<div class="set-details">
    <div class="rpe-row">
      <span class="tiny faint">RPE</span>
      ${[6, 7, 8, 9, 10].map((v) => `<button class="rpe-chip${row.rpe === v ? ' is-on' : ''}" data-act="rpe" data-ex="${esc(ex.id)}" data-i="${i}" data-v="${v}">${v}</button>`).join('')}
    </div>
    <input class="set-note" type="text" placeholder="ملاحظة على السِت (اختياري)" value="${esc(row.note || '')}"
      data-field="note" data-ex="${esc(ex.id)}" data-i="${i}">
  </div>` : ''}`;
}

/** One tap to fill this lift with the numbers he did last time. */
function lastChip(ex) {
  const last = lastSetsFor(store.state.logs, ex.id, 1)[0];
  if (!last || store.state.active?.entries?.[ex.id]?.some((r) => r.done)) return '';
  const weight = Number(last.weight) ? `${fmtWeight(last.weight)} كجم` : 'وزن الجسم';
  return `<button class="last-chip" data-act="fill-last" data-ex="${esc(ex.id)}">
    ${icon('timer')} آخر مرة ${weight} × ${last.reps} · سجّل زيها
  </button>`;
}

function liftCard(ex) {
  const rx = rxFor(ex);
  const rows = rowsFor(ex, rx);
  const done = rows.filter((r) => r.done).length;
  const all = rows.length && done >= rows.length;
  const cue = ex.cue || '';
  return `<section class="lift${all ? ' lift--done' : ''}">
    <header class="lift__head">
      <div>
        <div class="lift__name">${esc(ex.name)}</div>
        <div class="lift__sub">${esc(muscleName(ex.muscle) || ex.muscle || '')} · ${done}/${rows.length} سِت${rx.label ? ' · ' + esc(rx.label) : ''}</div>
      </div>
      <div class="lift__side">
        <button class="lift__cam" data-act="open-form" data-ex="${esc(ex.id)}" aria-label="صوّر السِت بالكاميرا">صوّر</button>
        ${all ? `<span class="done-pill">${icon('check')} تم</span>` : `<span class="lift__count">${done}/${rows.length}</span>`}
      </div>
    </header>
    ${lastChip(ex)}
    ${cue ? `<div class="lift__cue">${esc(cue)}</div>` : ''}
    <div class="set-table">
      <div class="set-head"><span>سِت</span><span>عدة</span><span>كجم</span><span></span><span></span></div>
      ${rows.map((row, i) => setRow(ex, row, i, rx)).join('')}
    </div>
    <button class="add-set" data-act="add-set" data-ex="${esc(ex.id)}">+ زوّد سِت</button>
  </section>`;
}

function totals() {
  const a = store.state.active;
  const exs = exercisesOf();
  let done = 0;
  let planned = 0;
  let volume = 0;
  for (const ex of exs) {
    const rx = rxFor(ex);
    const rows = rowsFor(ex, rx);
    planned += rows.length;
    for (const row of rows) {
      if (row.done) { done += 1; volume += setVolume(row); }
    }
  }
  return { done, planned, volume };
}


/** What the camera screen needs to know about the open lift. */
export function activeExercise(id) {
  const ex = exercisesOf().find((x) => x.id === id);
  if (!ex) return null;
  const rx = rxFor(ex);
  return { id: ex.id, name: ex.name, sets: rx.sets, reps: rx.reps, unit: ex.unit || 'عدة', muscle: ex.muscle };
}

/** Save a set that was counted on the camera screen into the next free row. */
export function logFromCamera(id, reps) {
  const ex = exercisesOf().find((x) => x.id === id);
  if (!ex) return false;
  const rx = rxFor(ex);
  const rows = rowsFor(ex, rx);
  const i = rows.findIndex((r) => !r.done);
  if (i < 0) return false;
  logSet(ex, { ...rows[i], reps: Number(reps) || rows[i].reps }, i);
  return true;
}

/* ---- the exercise picker ------------------------------------ */

/** A full screen list, so it works with one hand and no overlay tricks. */
function pickerView() {
  const ui = store.state.ui.picker || {};
  const muscle = ui.muscle || null;
  const current = exercisesOf();
  const inSession = new Set(current.map((x) => x.id));
  const chip = (key, label) => `<button class="chip-btn${(muscle || null) === key ? ' is-on' : ''}"
    data-act="picker-muscle" data-v="${key || ''}">${label}</button>`;

  const currentRows = current.map((x) => `<div class="lib-row">
      <div class="lib-row__main">
        <div class="lib-row__name">${esc(x.name)}</div>
        <div class="lib-row__sub">${esc(muscleName(x.muscle) || x.muscle || '')}${x.equipment ? ' · ' + esc(x.equipment) : ''}</div>
      </div>
      <button class="lib-btn lib-btn--on" data-act="drop-ex" data-id="${esc(x.id)}">شيل</button>
    </div>`).join('');

  const libRows = searchLibrary('', muscle).filter((x) => !inSession.has(x.id)).map((x) => `<div class="lib-row" data-name="${esc(x.name)} ${esc(muscleName(x.muscle))} ${esc(x.equipment)}">
      <div class="lib-row__main">
        <div class="lib-row__name">${esc(x.name)}</div>
        <div class="lib-row__sub">${esc(muscleName(x.muscle))} · ${esc(x.equipment)} · ${x.sets}×${x.reps}</div>
      </div>
      <button class="lib-btn" data-act="add-lib" data-id="${esc(x.id)}">أضف</button>
      <button class="lib-btn lib-btn--ghost" data-act="add-routine" data-id="${esc(x.id)}">للروتين</button>
    </div>`).join('');

  return `<div class="view picker">
    <header class="picker__head">
      <button class="icon-btn" data-act="close-picker" aria-label="رجوع">→</button>
      <div>
        <div class="h2">تعديل التمرين</div>
        <div class="tiny faint">${current.length} تمرين في التمرين ده</div>
      </div>
    </header>
    <input class="sheet__search" type="search" inputmode="search" placeholder="دوّر على تمرين…" data-picker="q">
    <div class="chip-row">${chip(null, 'الكل')}${MUSCLE_ORDER.map((m) => chip(m, muscleName(m))).join('')}</div>
    <section class="card fade-in">
      <div class="sheet__label">في التمرين</div>
      ${currentRows}
    </section>
    <section class="card fade-in">
      <div class="sheet__label">مكتبة التمارين · ${searchLibrary('', muscle).length}</div>
      ${libRows || '<p class="muted tiny">مفيش تمارين في القسم ده.</p>'}
    </section>
  </div>`;
}

export const sessionView = {
  name: 'session',

  render() {
    const a = ensureActive();
    if (store.state.ui.picker?.open) return pickerView();
    const exs = exercisesOf();
    const t = totals();
    const r = routine();
    return `<div class="view workout">
      <header class="wk-head">
        <div class="wk-top">
          <div class="wk-title">
            <div class="wk-day">${esc(a.dayName || day().name)}</div>
            <div class="wk-sub">${esc(r.name)}</div>
          </div>
          <button class="btn btn--finish btn--sm" data-act="finish">خلّص</button>
        </div>
        <div class="wk-timer-row">
          <span class="wk-timer num" id="wk-timer">${clockTime(Date.now() - a.startedAt - (a.paused || 0))}</span>
          <button class="icon-btn icon-btn--dark" data-act="pause" aria-label="وقف الوقت مؤقتًا">${icon('timer')}</button>
        </div>
      </header>

      <div class="wk-stats">
        <div class="stat-tile"><b>${t.done}/${t.planned}</b><span>سِت مخلص</span></div>
        <div class="stat-tile"><b>${compact(t.volume)}</b><span>حجم (كجم)</span></div>
      </div>

      <div class="lifts">${exs.map(liftCard).join('')}</div>

      <button class="btn btn--ghost btn--block" data-act="open-picker">+ زوّد تمرين أو شيل واحد</button>
      <button class="btn btn--finish btn--block btn--lg" data-act="finish">${icon('check')} خلّص التمرين</button>
    </div>`;
  },

  mount() {
    clearInterval(tickTimer);
    // the picker is fixed to the screen, so it cannot live inside a transformed view
    document.querySelectorAll('body > .sheet, body > .sheet-back').forEach((n) => n.remove());
    const back = document.querySelector('#view .sheet-back');
    const sheet = document.querySelector('#view .sheet');
    if (back && sheet) { document.body.appendChild(back); document.body.appendChild(sheet); }
    tickTimer = setInterval(() => {
      const a = store.state.active;
      const node = $('#wk-timer');
      if (a && node) node.textContent = clockTime(Date.now() - a.startedAt - (a.paused || 0));
    }, 1000);
  },

  unmount() {
    clearInterval(tickTimer);
    document.querySelectorAll('body > .sheet, body > .sheet-back').forEach((n) => n.remove());
  },

  action(act, el) {
    const a = ensureActive();
    const exId = el?.dataset?.ex;

    if (act === 'toggle-set') {
      const i = Number(el.dataset.i);
      const ex = exercisesOf().find((e) => e.id === exId);
      const rows = rowsFor(ex, rxFor(ex));
      const row = rows[i];
      if (!row) return true;
      if (row.done) { undoSet(ex, row, i); rerender(); return true; }
      logSet(ex, row, i);
      rerender();
      return true;
    }

    if (act === 'add-set') {
      const ex = exercisesOf().find((e) => e.id === exId);
      const rx = rxFor(ex);
      const rows = rowsFor(ex, rx);
      const last = rows[rows.length - 1];
      patchActive((s) => {
        s.entries = s.entries || {};
        s.entries[exId] = [...rows, { reps: last?.reps ?? rx.reps, weight: last?.weight ?? 0, rpe: null, note: '', done: false, details: false }];
      });
      rerender();
      return true;
    }

    if (act === 'row-details') {
      const i = Number(el.dataset.i);
      const ex = exercisesOf().find((e) => e.id === exId);
      const rows = rowsFor(ex, rxFor(ex));
      patchActive((s) => {
        s.entries = s.entries || {};
        s.entries[exId] = rows.map((r, k) => (k === i ? { ...r, details: !r.details } : r));
      });
      rerender();
      return true;
    }

    if (act === 'rpe') {
      const i = Number(el.dataset.i);
      const v = Number(el.dataset.v);
      const ex = exercisesOf().find((e) => e.id === exId);
      const rows = rowsFor(ex, rxFor(ex));
      patchActive((s) => {
        s.entries = s.entries || {};
        s.entries[exId] = rows.map((r, k) => (k === i ? { ...r, rpe: r.rpe === v ? null : v } : r));
      });
      rerender();
      return true;
    }

    if (act === 'open-form') {
      location.hash = `#/form/${exId}`;
      return true;
    }

    if (act === 'open-picker') {
      store.update((st) => { st.ui.picker = { open: true, muscle: null }; });
      rerender();
      return true;
    }

    if (act === 'close-picker') {
      store.update((st) => { st.ui.picker = { open: false, muscle: null }; });
      rerender();
      return true;
    }

    if (act === 'picker-muscle') {
      const v = el.dataset.v || null;
      store.update((st) => { st.ui.picker = { open: true, muscle: v }; });
      rerender();
      return true;
    }

    if (act === 'add-lib' || act === 'add-routine') {
      const id = el.dataset.id;
      if (!exerciseById(id)) return true;
      if (act === 'add-lib') {
        patchActive((st) => { st.extra = [...new Set([...(st.extra || []), id])]; });
        toast('زوّدناه في التمرين ده');
      } else {
        store.update((st) => {
          const k = editKey();
          const ed = st.routines.edits[k] || { add: [], remove: [] };
          ed.add = [...new Set([...(ed.add || []), id])];
          ed.remove = (ed.remove || []).filter((x) => x !== id);
          st.routines.edits[k] = ed;
        });
        toast('بقى جزء من التمرين ده');
      }
      rerender();
      return true;
    }

    if (act === 'drop-ex') {
      const id = el.dataset.id;
      const inBase = baseExercises().some((x) => x.id === id);
      store.update((st) => {
        const k = editKey();
        const ed = st.routines.edits[k] || { add: [], remove: [] };
        ed.add = (ed.add || []).filter((x) => x !== id);
        if (inBase) ed.remove = [...new Set([...(ed.remove || []), id])];
        st.routines.edits[k] = ed;
        if (st.active) st.active.extra = (st.active.extra || []).filter((x) => x !== id);
        if (st.active?.entries) delete st.active.entries[id];
      });
      rerender();
      return true;
    }

    if (act === 'fill-last') {
      const ex = exercisesOf().find((x) => x.id === exId);
      if (!ex) return true;
      const rx = rxFor(ex);
      const last = lastSetsFor(store.state.logs, exId, rx.sets);
      if (!last.length) return true;
      patchActive((st) => {
        st.entries = st.entries || {};
        st.entries[exId] = Array.from({ length: rx.sets }, (_, i) => {
          const p = last[i] || last[last.length - 1];
          return { reps: p.reps, weight: p.weight, rpe: null, note: '', done: false, details: false };
        });
      });
      toast('جبت أرقام آخر مرة');
      rerender();
      return true;
    }

    if (act === 'pause') {
      patchActive((s) => { s.paused = s.paused ? 0 : Date.now() - s.startedAt; });
      toast(a.paused ? 'الوقت شغال تاني' : 'الوقت واقف');
      return true;
    }

    if (act === 'finish') return finish();
    if (act === 'close') { location.hash = '#/today'; return true; }
    return false;
  },

  /** Keep typed values in the store as he types, not only on check. */
  input(el) {
    if (el.dataset.picker === 'q') {
      const q = el.value.trim();
      $$('.lib-row[data-name]').forEach((row) => {
        row.hidden = q ? !(row.dataset.name || '').includes(q) : false;
      });
      return;
    }
    const exId = el.dataset.ex;
    const i = Number(el.dataset.i);
    const field = el.dataset.field;
    const ex = exercisesOf().find((e) => e.id === exId);
    if (!ex) return;
    const rows = rowsFor(ex, rxFor(ex));
    const value = field === 'note' ? el.value : Number(el.value) || 0;
    patchActive((s) => {
      s.entries = s.entries || {};
      s.entries[exId] = rows.map((r, k) => (k === i ? { ...r, [field]: value } : r));
    });
  }
};

/* ---- logging ------------------------------------------------ */

function logSet(ex, row, i) {
  const a = store.state.active;
  const before = bestByExercise(store.state.logs).find((b) => b.exId === ex.id);
  const entry = {
    id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: a.date, routineId: a.routineId, dayId: a.dayId, dayName: a.dayName,
    exId: ex.id, exName: ex.name, muscle: ex.muscle,
    index: i, weight: Number(row.weight) || 0, reps: Number(row.reps) || 0,
    rpe: row.rpe || null, note: row.note || '', ts: Date.now()
  };
  const isPr = entry.weight > 0 && (!before || entry.weight > before.weight || e1rm(entry.weight, entry.reps) > before.e1rm);

  store.update((s) => {
    s.logs.push({ ...entry, pr: isPr });
    s.active.entries[ex.id] = rowsFor(ex, rxFor(ex)).map((r, k) => (k === i ? { ...r, done: true } : r));
  });
  haptic(15);
  const rest = ex.rest || 60;
  if (rest > 0) {
    const endsAt = Date.now() + rest * 1000;
    patchActive((s) => { s.restEndsAt = endsAt; });
    beginRest(rest, endsAt);
  }
  if (isPr) { beep(2); toast(`🏅 رقم قياسي جديد: ${ex.name} ${fmtWeight(entry.weight)} كجم × ${entry.reps}`); }
}

function undoSet(ex, row, i) {
  const a = store.state.active;
  store.update((s) => {
    const idx = s.logs.findIndex((l) => l.date === a.date && l.exId === ex.id && l.index === i);
    if (idx !== -1) s.logs.splice(idx, 1);
    s.active.entries[ex.id] = rowsFor(ex, rxFor(ex)).map((r, k) => (k === i ? { ...r, done: false } : r));
  });
  haptic(8);
}

/* ---- finish ------------------------------------------------- */

function finish() {
  const a = store.state.active;
  if (!a) { location.hash = '#/today'; return true; }
  const t = totals();
  if (!t.done) { toast('لسه مفيش سِت مسجل', { warn: true }); return true; }
  const minutes = Math.max(1, minutesSince(Date.now() - a.startedAt - (a.paused || 0)));
  const exs = exercisesOf();
  const exercises = exs.filter((ex) => rowsFor(ex, rxFor(ex)).some((r) => r.done)).length;
  const prs = store.state.logs.filter((l) => l.date === a.date && l.pr && l.routineId === a.routineId).map((l) => l.exName);

  store.update((s) => {
    s.sessions[a.date] = {
      sessionKey: a.dayId, dayId: a.dayId, dayName: a.dayName, routineId: a.routineId, dayIndex: a.dayIndex,
      sets: t.done, exercises, minutes, volume: Math.round(t.volume),
      finishedAt: new Date().toISOString(), partial: t.done < t.planned,
      prs: [...new Set(prs)]
    };
    s.lastDay = { ...(s.lastDay || {}), [a.routineId]: a.dayIndex };
    s.active = null;
  });
  endRest();
  beep(2);
  haptic([20, 40, 20]);
  location.hash = '#/summary';
  return true;
}

function rerender() {
  const host = $('#view');
  if (!host || !store.state.active) return;
  host.innerHTML = sessionView.render();
  sessionView.mount();
}
