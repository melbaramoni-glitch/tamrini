/* ============================================================
   store.js · one small persisted store with schema migrations
   ------------------------------------------------------------
   - a single JSON document in localStorage, written debounced
   - every read goes through hydrate(), so a document written by
     an older build can never crash a newer one
   - migrations run in order; each one only upgrades one version
   ============================================================ */

import { dateKey, todayKey } from './ui.js?v=5';

export const SCHEMA_VERSION = 4;
const KEY = 'tamrini.state';
const LEGACY = {
  start: 'tamrini.start',
  sessions: 'tamrini.sessions',
  prayer: 'tamrini.prayer',
  remind: 'tamrini.remind',
  remindLog: 'tamrini.remindLog'
};

/** The Egyptian week starts on Saturday. */
export function startOfWeekKey(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 1) % 7));
  return dateKey(x);
}

function defaults() {
  return {
    version: SCHEMA_VERSION,
    programmeStart: startOfWeekKey(),
    sessions: {},          // 'YYYY-MM-DD' -> { sessionKey, sets, exercises, minutes, finishedAt, partial }
    logs: [],              // every set ever logged: { id, date, routineId, dayId, exId, exName, muscle, index, weight, reps, rpe, note, ts }
    active: null,          // { routineId, dayId, date, startedAt, cursor, entries: { exId: [ {w,r,rpe,note} ] }, restEndsAt }
    settings: { reminder: false, sound: true, haptics: true, unit: 'kg' },
    routines: { active: 'home', tm: { squat: 40, bench: 40, dead: 60, press: 25 }, edits: {} },
    prayer: null,          // { date, timings, sunrise, hijri, fetchedAt }
    reminderLog: {},       // 'YYYY-MM-DD.Fajr' -> true
    ui: { lastTab: 'today' }
  };
}

/* ---- migration chain ---------------------------------------- */
/* v1 kept five loose keys; v2 is one versioned document.        */
function readLegacy() {
  const get = (k) => { try { const raw = localStorage.getItem(k); return raw === null ? null : JSON.parse(raw); } catch { return null; } };
  const start = get(LEGACY.start);
  const oldSessions = get(LEGACY.sessions) || {};
  const prayer = get(LEGACY.prayer);
  const remind = get(LEGACY.remind);
  const log = get(LEGACY.remindLog) || {};
  if (!start && !Object.keys(oldSessions).length && !prayer && remind === null) return null;

  const state = defaults();
  if (typeof start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(start)) state.programmeStart = startOfWeekKey(new Date(`${start}T00:00:00`));
  for (const [day, v] of Object.entries(oldSessions)) {
    if (!v || !v.key) continue;
    state.sessions[day] = {
      sessionKey: v.key,
      sets: {},
      exercises: Number(v.exercises) || 0,
      minutes: Number(v.minutes) || 0,
      finishedAt: `${day}T12:00:00`,
      partial: false
    };
  }
  if (prayer && prayer.timings) {
    state.prayer = { date: prayer.date || todayKey(), timings: prayer.timings, sunrise: prayer.sunrise || null, hijri: prayer.hijri || '', fetchedAt: Date.now() };
  }
  if (remind === true) state.settings.reminder = true;
  state.reminderLog = log && typeof log === 'object' ? log : {};
  return state;
}

const migrations = [
  {
    // v1 kept five loose keys; v2 made one versioned document
    from: 1,
    to: 2,
    run: (s) => s
  },
  {
    // v4 lets him add or drop exercises from a routine day, and add extras to one session
    from: 3,
    to: 4,
    run: (s) => ({
      ...s,
      routines: { ...(s.routines || {}), edits: (s.routines && s.routines.edits) || {} },
      active: s.active ? { ...s.active, extra: Array.isArray(s.active.extra) ? s.active.extra : [] } : null
    })
  },
  {
    // v2 stored only "how many exercises"; v3 stores every set with weight, reps, RPE and note
    from: 2,
    to: 3,
    run: (s) => ({
      ...s,
      logs: Array.isArray(s.logs) ? s.logs : [],
      routines: s.routines && s.routines.active ? s.routines : { active: 'home', tm: { squat: 40, bench: 40, dead: 60, press: 25 } },
      settings: { ...(s.settings || {}), unit: (s.settings && s.settings.unit) || 'kg' }
    })
  }
];

function migrate(raw) {
  if (!raw) return null;
  let doc = raw;
  const version = Number(doc.version) || 1;
  if (version === 1 && !doc.sessions) return null; // unreadable, start clean
  for (const step of migrations) {
    if (version <= step.from) doc = step.run(doc);
  }
  doc.version = SCHEMA_VERSION;
  return doc;
}

/** Merge into defaults so an old/partial document always has every field. */
function hydrate(doc) {
  const base = defaults();
  if (!doc) return base;
  return {
    ...base,
    ...doc,
    version: SCHEMA_VERSION,
    settings: { ...base.settings, ...(doc.settings || {}) },
    sessions: { ...(doc.sessions || {}) },
    logs: Array.isArray(doc.logs) ? doc.logs : [],
    routines: {
      ...base.routines,
      ...(doc.routines || {}),
      tm: { ...base.routines.tm, ...((doc.routines || {}).tm || {}) },
      edits: { ...((doc.routines || {}).edits || {}) }
    },
    reminderLog: { ...(doc.reminderLog || {}) },
    ui: { ...base.ui, ...(doc.ui || {}) },
    programmeStart: doc.programmeStart || base.programmeStart
  };
}

function read() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { raw = null; }
  if (raw) return hydrate(migrate(raw));
  const legacy = readLegacy();
  if (legacy) return hydrate(legacy);
  return hydrate(null);
}

/* ---- store -------------------------------------------------- */
const listeners = new Set();
let state = read();
let writeTimer = null;

function flush() {
  clearTimeout(writeTimer);
  writeTimer = null;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep in memory */ }
}

function scheduleWrite() {
  clearTimeout(writeTimer);
  writeTimer = setTimeout(flush, 120);
}

export const store = {
  get state() { return state; },

  /** Mutate a draft copy; the store notifies and persists once. */
  update(mutator) {
    const draft = structuredClone(state);
    mutator(draft);
    state = draft;
    scheduleWrite();
    for (const fn of listeners) { try { fn(state); } catch { /* listener errors stay local */ } }
    return state;
  },

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** Everything he has, as one file. */
  exportJSON() {
    return JSON.stringify(state, null, 2);
  },

  /** Replace the whole document with one he picked from a file. */
  importJSON(text) {
    let doc = null;
    try { doc = JSON.parse(text); } catch { return { ok: false, reason: 'الملف مش مقروء' }; }
    if (!doc || typeof doc !== 'object' || !('sessions' in doc || 'logs' in doc || 'version' in doc)) {
      return { ok: false, reason: 'ده مش ملف نسخة من تمريني' };
    }
    state = hydrate(migrate(doc));
    flush();
    for (const fn of listeners) { try { fn(state); } catch { /* listener errors stay local */ } }
    return { ok: true, logs: state.logs.length, sessions: Object.keys(state.sessions).length };
  },

  /** Ask the browser to keep this data instead of evicting it. */
  async persist() {
    try {
      if (!navigator.storage || !navigator.storage.persist) return 'unsupported';
      if (navigator.storage.persisted && await navigator.storage.persisted()) return 'granted';
      return (await navigator.storage.persist()) ? 'granted' : 'denied';
    } catch { return 'unsupported'; }
  },

  async storageInfo() {
    try {
      const out = { persisted: false, usage: 0, quota: 0 };
      if (navigator.storage && navigator.storage.persisted) out.persisted = await navigator.storage.persisted();
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        out.usage = est.usage || 0;
        out.quota = est.quota || 0;
      }
      return out;
    } catch { return null; }
  },

  /** Wipe progress but keep the chosen settings. */
  resetProgress() {
    this.update((s) => {
      s.sessions = {};
      s.logs = [];
      s.active = null;
      s.programmeStart = startOfWeekKey();
      s.reminderLog = {};
    });
  },

  flush
};

// Never lose the last change when the app is backgrounded or closed.
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
window.addEventListener('pagehide', flush);
