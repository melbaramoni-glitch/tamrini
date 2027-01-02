/* ============================================================
   tracker.js · everything derived from the set log
   ------------------------------------------------------------
   The log is a flat list of sets. Records, volume, history and
   the charts are all computed from it here, so the store only
   ever holds facts and never a number we could get wrong.
   ============================================================ */

import { MUSCLES } from './routines.js';
import { pad2 } from './ui.js';

export const e1rm = (weight, reps) => {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (!w || !r) return 0;
  return Math.round(w * (1 + r / 30));   // Epley
};

export const setVolume = (set) => (Number(set.weight) || 0) * (Number(set.reps) || 0);

export const fmtWeight = (w) => {
  const n = Number(w) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
};

export function compact(n) {
  const v = Math.round(Number(n) || 0);
  if (v >= 10000) return `${(v / 1000).toFixed(1)}k`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return String(v);
}

/** Best set per exercise: heaviest weight, and best estimated 1RM. */
export function bestByExercise(logs) {
  const best = new Map();
  for (const log of logs) {
    if (!log.exId) continue;
    const cur = best.get(log.exId) || { exId: log.exId, name: log.exName, muscle: log.muscle, weight: 0, reps: 0, e1rm: 0, date: log.date };
    const w = Number(log.weight) || 0;
    const r = Number(log.reps) || 0;
    const est = e1rm(w, r);
    if (w > cur.weight || (w === cur.weight && r > cur.reps)) {
      cur.weight = w; cur.reps = r; cur.date = log.date; cur.name = log.exName || cur.name; cur.muscle = log.muscle || cur.muscle;
    }
    if (est > cur.e1rm) cur.e1rm = est;
    best.set(log.exId, cur);
  }
  return [...best.values()].sort((a, b) => b.e1rm - a.e1rm);
}

/** What he lifted last time for this exercise, so the row is pre-filled. */
export function lastTime(logs, exId) {
  for (let i = logs.length - 1; i >= 0; i--) {
    if (logs[i].exId === exId) return logs[i];
  }
  return null;
}

export function lastSetsFor(logs, exId, count = 4) {
  const out = [];
  for (let i = logs.length - 1; i >= 0 && out.length < count; i--) {
    if (logs[i].exId === exId) out.unshift(logs[i]);
  }
  return out;
}

/** Sets grouped into sessions by date + routine day. */
export function sessionsFrom(logs) {
  const map = new Map();
  for (const log of logs) {
    const key = `${log.date}|${log.dayId}`;
    if (!map.has(key)) map.set(key, { key, date: log.date, dayId: log.dayId, dayName: log.dayName, routineId: log.routineId, sets: [], volume: 0 });
    const s = map.get(key);
    s.sets.push(log);
    s.volume += setVolume(log);
    if (log.dayName) s.dayName = log.dayName;
  }
  return [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function sessionStats(session) {
  const muscles = new Set(session.sets.map((s) => s.muscle).filter(Boolean));
  return {
    volume: Math.round(session.volume),
    sets: session.sets.length,
    exercises: muscles.size && session.sets.length ? new Set(session.sets.map((s) => s.exId)).size : 0,
    minutes: session.minutes || 0
  };
}

/** Volume per week for the last N weeks, oldest first. */
export function weeklyVolume(logs, weeks = 8, now = new Date()) {
  const out = [];
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 1) % 7));   // this week's Saturday
  for (let i = weeks - 1; i >= 0; i--) {
    const from = new Date(start.getFullYear(), start.getMonth(), start.getDate() - i * 7);
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
    const total = logs.reduce((n, l) => {
      const d = new Date(`${l.date}T00:00:00`);
      return d >= from && d < to ? n + setVolume(l) : n;
    }, 0);
    out.push({ label: `${pad2(from.getDate())}/${pad2(from.getMonth() + 1)}`, volume: Math.round(total), from });
  }
  return out;
}

/** Volume and sets per muscle over the last N days. */
export function muscleVolume(logs, days = 30, now = new Date()) {
  const from = new Date(now.getTime() - days * 86400000);
  const acc = new Map();
  for (const log of logs) {
    if (new Date(`${log.date}T00:00:00`) < from) continue;
    const key = log.muscle || 'other';
    const cur = acc.get(key) || { muscle: key, volume: 0, sets: 0 };
    cur.volume += setVolume(log);
    cur.sets += 1;
    acc.set(key, cur);
  }
  return [...acc.values()].sort((a, b) => b.volume - a.volume);
}

/** Estimated 1RM over time for one exercise. */
export function e1rmSeries(logs, exId) {
  const byDate = new Map();
  for (const log of logs) {
    if (log.exId !== exId) continue;
    const v = e1rm(log.weight, log.reps);
    if (v > (byDate.get(log.date) || 0)) byDate.set(log.date, v);
  }
  return [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, value]) => ({ date, value }));
}

/* ---- charts (plain SVG, no library) ------------------------- */

export function barChart(data, { height = 110 } = {}) {
  const max = Math.max(1, ...data.map((d) => d.volume));
  const cols = data.map((d, i) => {
    const pct = Math.max(2, Math.round((d.volume / max) * 100));
    const last = i === data.length - 1;
    return `<div class="bars__col${last ? ' bars__col--now' : ''}" title="${d.volume} كجم">
      <i style="height:${pct}%"></i><span>${d.label}</span>
    </div>`;
  }).join('');
  return `<div class="bars" style="height:${height}px" role="img" aria-label="الحجم بالأسبوع">${cols}</div>`;
}

export function lineChart(points, { height = 90 } = {}) {
  if (points.length < 2) return '';
  const max = Math.max(...points.map((p) => p.value)) * 1.08;
  const min = Math.min(...points.map((p) => p.value)) * 0.92;
  const span = Math.max(1, max - min);
  const step = 300 / (points.length - 1);
  const coords = points.map((p, i) => [i * step, height - 10 - ((p.value - min) / span) * (height - 20)]);
  const path = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${path} L300 ${height} L0 ${height} Z`;
  const dots = coords.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.6" fill="var(--accent)"></circle>`).join('');
  return `<svg class="chart chart--line" viewBox="0 0 300 ${height}" preserveAspectRatio="none" role="img" aria-label="تطور أقصى وزن">
    <path d="${area}" fill="var(--accent-soft)"></path>
    <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round"></path>
    ${dots}</svg>`;
}

export function muscleLabel(key) {
  return MUSCLES[key] || key;
}
