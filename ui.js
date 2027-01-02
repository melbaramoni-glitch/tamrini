/* ============================================================
   ui.js · tiny rendering + device helpers used by every view
   ============================================================ */

export const $  = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const ICONS = {
  dumbbell: '<path d="M6.5 8v8M3.5 10v4M17.5 8v8M20.5 10v4M6.5 12h11"/>',
  pulse: '<path d="M2 12h4l2.5-6 3.5 12 2.5-6H22"/>',
  flame: '<path d="M12 3c3 4 5 6 5 9.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2.5-4.5 0 2 1 3 2 3 0-3 .5-5 .5-8z"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  prayer: '<path d="M4 21v-7a8 8 0 0 1 16 0v7"/><path d="M2 21h20"/><path d="M12 6V3.5"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  chart: '<path d="M4 20v-6M12 20V6M20 20v-9"/><path d="M2 20h20"/>',
  back: '<path d="M9 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  play: '<path d="M7 4.5v15l13-7.5z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.5 6.4"/><path d="M20 5v6h-6"/>',
  bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'
};

export function icon(name, cls = '') {
  const body = ICONS[name] || ICONS.dumbbell;
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" width="24" height="24" fill="none"
    stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true">${body}</svg>`;
}

/* numbers & time ------------------------------------------------ */
export const pad2 = (n) => String(n).padStart(2, '0');
export const dateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const fromKey = (k) => new Date(`${k}T00:00:00`);
export const todayKey = () => dateKey(new Date());
export const minutesSince = (ms) => Math.max(0, Math.round(ms / 60000));

/** "4:07" style countdown for timers */
export function mmss(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
}

/** "ساعة و 12 دقيقة" style for prayer countdowns */
export function humanLeft(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} ساعة و ${m} دقيقة`;
  if (m > 0) return `${m} دقيقة و ${s} ثانية`;
  return `${s} ثانية`;
}

export function clockTime(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`;
}

/* device feedback ---------------------------------------------- */
export function haptic(pattern = 12) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* ignore */ }
}

let audioCtx = null;
export function beep(times = 1) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = audioCtx || new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    for (let i = 0; i < times; i++) {
      const t0 = audioCtx.currentTime + i * 0.42;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.type = 'sine'; osc.frequency.value = i % 2 ? 660 : 880;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
      osc.start(t0); osc.stop(t0 + 0.36);
    }
  } catch { /* audio blocked until a gesture; harmless */ }
}

/* toast --------------------------------------------------------- */
let toastTimer = null;
export function toast(message, { warn = false, ms = 3200 } = {}) {
  const node = $('#toast');
  if (!node) return;
  node.textContent = message;
  node.classList.toggle('toast--warn', warn);
  node.dataset.show = 'true';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.dataset.show = 'false'; }, ms);
}

/* notification -------------------------------------------------- */
export async function askNotifications() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}

export function notify(title, body, tag) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, dir: 'rtl', lang: 'ar', tag, badge: './icon-192.png' });
      return true;
    }
  } catch { /* iOS Safari only allows this inside a service worker; fall back to toast */ }
  return false;
}

/* misc ---------------------------------------------------------- */
export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return 'لسه صاحي';
  if (h < 12) return 'صباح الخير';
  if (h < 17) return 'نهارك سعيد';
  return 'مساء الخير';
}

export const DAY_NAMES = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

export function longDate(d = new Date()) {
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export function debounce(fn, ms = 200) {
  let t = null;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/* ---- rest timer (a pill that keeps running everywhere) ------- */
let restEndsAt = 0;
let restTotal = 0;
let restTimer = null;

export function beginRest(seconds, endsAt) {
  restTotal = Math.max(1, seconds);
  restEndsAt = endsAt || Date.now() + seconds * 1000;
  const pill = document.getElementById('rest-pill');
  if (pill) pill.dataset.show = 'true';
  clearInterval(restTimer);
  restTimer = setInterval(restTick, 1000);
  restTick();
}

export function endRest() {
  clearInterval(restTimer);
  restTimer = null;
  restEndsAt = 0;
  const pill = document.getElementById('rest-pill');
  if (pill) pill.dataset.show = 'false';
}

export function restRemaining() {
  return Math.max(0, restEndsAt - Date.now());
}

export function addRest(seconds) {
  if (!restEndsAt) return;
  restEndsAt += seconds * 1000;
  restTotal += seconds;
  restTick();
}

export function restTick() {
  const pill = document.getElementById('rest-pill');
  if (!pill || !restEndsAt) return;
  const left = restRemaining();
  const label = document.getElementById('rest-pill-time');
  if (label) label.textContent = mmss(left);
  if (left <= 0) {
    endRest();
    beep(2);
    haptic([30, 60, 30]);
    toast('الراحة خلصت — يلا السِت اللي بعده');
  }
}
