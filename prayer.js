/* ============================================================
   prayer.js · times for Giza, qibla, and the ten-minute reminder
   ------------------------------------------------------------
   Times come from the Aladhan API (Egyptian General Authority
   of Survey, method 5) and are cached per day in the store, so
   the card still works with no network.
   ============================================================ */

import { store } from './store.js';
import { todayKey, notify, beep, toast } from './ui.js';

export const LOC = { lat: 30.0131, lon: 31.2089, city: 'الجيزة' };
export const REMIND_MIN = 10;
export const API = 'https://api.aladhan.com/v1/timingsByCity?city=Giza&country=Egypt&method=5';

export const PRAYERS = [
  { key: 'Fajr', ar: 'الفجر' },
  { key: 'Dhuhr', ar: 'الظهر' },
  { key: 'Asr', ar: 'العصر' },
  { key: 'Maghrib', ar: 'المغرب' },
  { key: 'Isha', ar: 'العشاء' }
];

/** Today's cache, or null when we have never fetched. */
export function cached() {
  const p = store.state.prayer;
  return p && p.timings ? p : null;
}

export function isFresh() {
  const p = cached();
  return !!p && p.date === todayKey();
}

/**
 * Fetch today's times. Never throws: on failure the cached copy
 * is returned with `stale: true` so the view can say so plainly.
 */
export async function loadTimings({ force = false } = {}) {
  if (!force && isFresh()) return { ...cached(), stale: false };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(API, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const t = json?.data?.timings;
    if (!t || !t.Fajr) throw new Error('bad payload');
    const timings = {};
    for (const p of PRAYERS) timings[p.key] = String(t[p.key]).slice(0, 5);
    const hijriRaw = json.data.date?.hijri;
    const hijri = hijriRaw ? `${hijriRaw.day} ${hijriRaw.month?.ar || ''} ${hijriRaw.year} هـ`.trim() : '';
    const doc = {
      date: todayKey(),
      timings,
      sunrise: String(t.Sunrise || '').slice(0, 5) || null,
      hijri,
      fetchedAt: Date.now()
    };
    store.update((s) => { s.prayer = doc; });
    return { ...doc, stale: false };
  } catch (err) {
    const old = cached();
    return old ? { ...old, stale: old.date !== todayKey(), error: String(err.message || err) }
               : { timings: null, stale: true, error: String(err.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

function atTime(hhmm, date) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h || 0, m || 0, 0, 0);
}

/** Every prayer today, with its Date, in order. */
export function todayTimes(timings, now = new Date()) {
  return PRAYERS.map((p) => ({
    ...p,
    time: timings[p.key],
    at: atTime(timings[p.key], now),
    past: atTime(timings[p.key], now) <= now
  }));
}

export function nextPrayer(timings, now = new Date()) {
  if (!timings) return null;
  for (const p of PRAYERS) {
    const at = atTime(timings[p.key], now);
    if (at > now) return { ...p, at, tomorrow: false };
  }
  const at = atTime(timings.Fajr, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  return { ...PRAYERS[0], at, tomorrow: true };
}

/** Bearing from Giza to the Kaaba, in degrees from true north. */
export function qibla(lat = LOC.lat, lon = LOC.lon) {
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  const kLat = rad(21.4225);
  const kLon = rad(39.8262);
  const dLon = kLon - rad(lon);
  const y = Math.sin(dLon) * Math.cos(kLat);
  const x = Math.cos(rad(lat)) * Math.sin(kLat) - Math.sin(rad(lat)) * Math.cos(kLat) * Math.cos(dLon);
  return Math.round((deg(Math.atan2(y, x)) + 360) % 360);
}

/**
 * Fire the ten-minute reminder at most once per prayer per day.
 * Only runs while a tab is open — the view says so out loud.
 */
export function maybeRemind(now = new Date()) {
  const { settings, prayer, reminderLog } = store.state;
  if (!settings.reminder || !prayer?.timings) return null;
  for (const p of PRAYERS) {
    const at = atTime(prayer.timings[p.key], now);
    const from = new Date(at.getTime() - REMIND_MIN * 60000);
    if (now >= from && now < at) {
      const id = `${todayKey()}.${p.key}`;
      if (reminderLog[id]) return null;
      store.update((s) => { s.reminderLog[id] = true; });
      const body = `صلاة ${p.ar} بعد ${REMIND_MIN} دقايق (${prayer.timings[p.key]})`;
      const shown = notify('وقت الصلاة', body, `salah-${p.key}`);
      if (!shown) toast(`⏰ ${body}`);
      beep(2);
      return p;
    }
  }
  return null;
}
