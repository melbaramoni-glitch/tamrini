'use strict';

/* ====== إعدادات ثابتة ====== */
const PRAYERS = [
  { key: 'Fajr', ar: 'الفجر' },
  { key: 'Dhuhr', ar: 'الظهر' },
  { key: 'Asr', ar: 'العصر' },
  { key: 'Maghrib', ar: 'المغرب' },
  { key: 'Isha', ar: 'العشاء' }
];
const LOC = { lat: 30.0131, lon: 31.2089, city: 'الجيزة' };
const REMIND_MIN = 10;
const DAY_NAMES = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const TOTAL_WEEKS = 8;

/* أي يوم فيه تمرين: السبت A، الاتنين B، الأربع C */
const PLAN = { 6: 'A', 1: 'B', 3: 'C' };

/* ====== التمارين ======
   base: العدد في الأسبوع الأول، step: الزيادة كل أسبوع
   main: التمرين الأساسي (بيزيد له سِت في الأسبوع الخامس)
*/
const SESSIONS = {
  A: {
    name: 'قوة الجسم كله',
    short: 'قوة',
    icon: 'dumbbell',
    minutes: 30,
    desc: 'بالدمبلز: رجل، صدر، ضهر، كتف، بطن',
    items: [
      { name: 'تسخين: مشي في المكان', how: 'امشي في مكانك وحرّك دراعاتك شوية لحد ما جسمك يسخن.', sets: 1, base: 3, step: 0, unit: 'دقيقة', fixed: true, rest: 30 },
      { name: 'سكوات بالدمبل', how: 'الدمبلز جنبك، انزل لتحت كأنك بتقعد على كرسي، وبعدين اقف. ضهرك يفضل مفرود.', sets: 3, base: 10, step: 2, unit: 'عدة', main: true, rest: 60 },
      { name: 'بنش برس على الأرض', how: 'اتمدد على ضهرك على السجادة، الدمبلز في إيديك، اطلع لفوق وارجع بهدوء.', sets: 3, base: 10, step: 2, unit: 'عدة', main: true, rest: 60 },
      { name: 'سحب بالدمبل', how: 'اتني برجلك شوية وضهرك مفرود، اسحب الدمبلز ناحية بطنك وارجع.', sets: 3, base: 10, step: 2, unit: 'عدة', main: true, rest: 60 },
      { name: 'لانجز (خطوة قدام)', how: 'خطوة كبيرة قدام، انزل بركبتك الورانية لفوق شوية، وارجع. بدّل الرجل.', sets: 3, base: 8, step: 1, unit: 'عدة لكل رجل', rest: 60 },
      { name: 'رفع أكتاف جانبي', how: 'الدمبلز جنبك، ارفعهم على الجنب لحد ما يبقوا في مستوى كتفك.', sets: 3, base: 12, step: 2, unit: 'عدة', rest: 45 },
      { name: 'بلانك', how: 'اتسند على كوعك و سنان رجلك، جسمك يبقى خط مستقيم، وشد بطنك.', sets: 3, base: 30, step: 5, unit: 'ثانية', rest: 45 }
    ]
  },
  B: {
    name: 'كارديو وحرق',
    short: 'كارديو',
    icon: 'pulse',
    minutes: 30,
    desc: 'مشاية + وزن الجسم، لصحة القلب والحرق',
    items: [
      { name: 'تسخين: مشي سريع على المشاية', how: 'امشي ٥ دقايق على سرعة هادية، وارفع إيدك شوية.', sets: 1, base: 5, step: 0, unit: 'دقيقة', fixed: true, rest: 30 },
      { name: 'جري متقطع', how: 'دقيقة جري سريع، وبعدها دقيقتين مشي. كررها ٥ مرات. السرعة بتزيد كل أسبوع.', sets: 5, base: 1, step: 0, unit: 'دقيقة جري', fixed: true, rest: 0, extra: (w) => `جري ${(8 + 0.3 * (w - 1)).toFixed(1)} كم/س، ومشي ${(5 + 0.2 * (w - 1)).toFixed(1)} كم/س` },
      { name: 'سكوات بوزن الجسم', how: 'من غير دمبلز، انزل واقف بنفس الطريقة.', sets: 3, base: 15, step: 3, unit: 'عدة', rest: 45 },
      { name: 'بوش أب', how: 'لو صعب عليك، ارتكب على ركبك. جسمك يبقى مستقيم.', sets: 3, base: 8, step: 2, unit: 'عدة', rest: 60 },
      { name: 'جسر المؤخرة', how: 'اتمدد على ضهرك، رجلك على الأرض، ارفع وسطك لفوق واقفل المؤخرة.', sets: 3, base: 15, step: 3, unit: 'عدة', rest: 45 },
      { name: 'تبريد: مشي هادي', how: '٣ دقايق مشي بطيء والنفس يرجع طبيعي.', sets: 1, base: 3, step: 0, unit: 'دقيقة', fixed: true, rest: 0 }
    ]
  },
  C: {
    name: 'قوة + بطن',
    short: 'قوة وبطن',
    icon: 'flame',
    minutes: 30,
    desc: 'بالدمبلز: ضهر، كتف، وسط، وبطن',
    items: [
      { name: 'تسخين: مشي في المكان', how: '٣ دقايق مشي ولف دراعاتك.', sets: 1, base: 3, step: 0, unit: 'دقيقة', fixed: true, rest: 30 },
      { name: 'رومانيان ديدليفت', how: 'الدمبلز قدام فخدك، انزل بضهر مفرود لحد نص الساق، واطلع بشد الضهر.', sets: 3, base: 10, step: 2, unit: 'عدة', main: true, rest: 60 },
      { name: 'ضغط كتف بالدمبل', how: 'الدمبلز في مستوى ودنك، ارفعهم لفوق وارجع بهدوء.', sets: 3, base: 10, step: 2, unit: 'عدة', main: true, rest: 60 },
      { name: 'سكوات جوبلت', how: 'شيل دمبل واحد قدام صدرك واعمل سكوات.', sets: 3, base: 12, step: 2, unit: 'عدة', rest: 60 },
      { name: 'بطن (كرنش)', how: 'اتمدد على ضهرك، ارفع كتفك عن الأرض وشد بطنك، وارجع بهدوء.', sets: 3, base: 15, step: 3, unit: 'عدة', rest: 45 },
      { name: 'بلانك جانبي', how: 'اتسند على كوعك على الجنب، وارفع وسطك. بدّل الناحية.', sets: 3, base: 20, step: 5, unit: 'ثانية لكل ناحية', rest: 45 }
    ]
  }
};


/* ====== أيقونات SVG ====== */
const ICON_PATHS = {
  dumbbell: '<path d="M6.5 8v8M3.5 10v4M17.5 8v8M20.5 10v4M6.5 12h11"/>',
  pulse: '<path d="M2 12h4l2.5-6 3.5 12 2.5-6H22"/>',
  flame: '<path d="M12 3c3 4 5 6 5 9.5A5 5 0 0 1 7 12.5c0-2 1-3.5 2.5-4.5 0 2 1 3 2 3 0-3 .5-5 .5-8z"/>'
};
function icon(name, cls) {
  const p = ICON_PATHS[name] || ICON_PATHS.dumbbell;
  return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
}

/* ====== تخزين محلي ====== */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('tamrini.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tamrini.' + k, JSON.stringify(v)); } catch (e) {} }
};

const state = {
  tab: 'today',
  view: 'today',
  sessionKey: null,
  done: {},          // فهارس التمارين المخلصّة في الجلسة الحالية
  timings: null,
  sunrise: null,
  hijri: '',
  timingsNote: '',
  loading: false,
  rest: { left: 0, timer: null }
};

/* ====== أدوات مساعدة ====== */
const $ = (sel) => document.querySelector(sel);
const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmt = (mins) => `${Math.floor(mins / 60)}:${pad(mins % 60)}`;

function todayKey() { return dateKey(new Date()); }

function startOfWeek(d) {
  // الأسبوع يبدأ السبت في مصر
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const back = (x.getDay() + 1) % 7; // السبت = 0
  x.setDate(x.getDate() - back);
  return x;
}

function getStart() {
  let s = LS.get('start', null);
  if (!s) { s = dateKey(startOfWeek(new Date())); LS.set('start', s); }
  return new Date(s + 'T00:00:00');
}

function currentWeek() {
  const start = getStart();
  const now = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const days = Math.floor((now - start) / 86400000);
  return Math.min(TOTAL_WEEKS, Math.max(1, Math.floor(days / 7) + 1));
}

function sessions() { return LS.get('sessions', {}); }

function weekOfDate(d) {
  const start = getStart();
  const days = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 86400000);
  return Math.floor(days / 7) + 1;
}

function targetOf(item, week) {
  if (item.fixed) {
    if (item.unit === 'دقيقة') return `${item.base} دقيقة`;
    return `${item.sets} × ${item.base} ${item.unit}`;
  }
  const val = item.base + item.step * (week - 1);
  const sets = item.sets + (week >= 5 && item.main ? 1 : 0);
  return `${sets} × ${val} ${item.unit}`;
}

function restOf(item, week) {
  const base = item.rest || 45;
  return Math.max(20, base - (week - 1) * 4);
}

function showToast(msg, warn) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (warn ? ' warn' : '');
  t.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { t.hidden = true; }, 3200);
}

/* ====== الصلاة: حساب المواقيت والقبلة ====== */
function prayerDate(key, base) {
  const parts = (state.timings[key] || '00:00').split(':').map(Number);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), parts[0], parts[1], 0, 0);
}

function nextPrayer() {
  if (!state.timings) return null;
  const now = new Date();
  for (const p of PRAYERS) {
    const d = prayerDate(p.key, now);
    if (d.getTime() > now.getTime()) return { key: p.key, ar: p.ar, at: d, tomorrow: false };
  }
  const d = prayerDate('Fajr', new Date(now.getTime() + 86400000));
  return { key: 'Fajr', ar: 'الفجر', at: d, tomorrow: true };
}

function leftText(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} ساعة و ${m} دقيقة`;
  if (m > 0) return `${m} دقيقة و ${s} ثانية`;
  return `${s} ثانية`;
}

function qiblaBearing() {
  const toRad = (d) => d * Math.PI / 180;
  const toDeg = (r) => r * 180 / Math.PI;
  const kLat = toRad(21.4225), kLon = toRad(39.8262);
  const lat = toRad(LOC.lat), lon = toRad(LOC.lon);
  const dLon = kLon - lon;
  const y = Math.sin(dLon) * Math.cos(kLat);
  const x = Math.cos(lat) * Math.sin(kLat) - Math.sin(lat) * Math.cos(kLat) * Math.cos(dLon);
  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
    o.start(); o.stop(ctx.currentTime + 0.95);
  } catch (e) {}
}

function fireReminder(p, at) {
  const mins = REMIND_MIN;
  const msg = `صلاة ${p.ar} بعد ${mins} دقايق (${state.timings[p.key]})`;
  showToast(msg);
  beep();
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('وقت الصلاة يا محمود', { body: msg, dir: 'rtl', lang: 'ar', tag: 'salah-' + p.key });
    }
  } catch (e) {}
}

function maybeRemind() {
  if (LS.get('remind', false) !== true || !state.timings) return;
  const now = new Date();
  const log = LS.get('remindLog', {});
  const tk = todayKey();
  for (const p of PRAYERS) {
    const at = prayerDate(p.key, now);
    const remindAt = new Date(at.getTime() - REMIND_MIN * 60000);
    if (now >= remindAt && now < at) {
      const id = tk + '.' + p.key;
      if (log[id]) continue;
      log[id] = 1; LS.set('remindLog', log);
      fireReminder(p, at);
      return;
    }
  }
}

async function loadPrayers(force) {
  const tk = todayKey();
  const cache = LS.get('prayer', null);
  if (!force && cache && cache.date === tk && cache.timings) {
    state.timings = cache.timings; state.sunrise = cache.sunrise; state.hijri = cache.hijri; state.timingsNote = '';
    return;
  }
  state.loading = true;
  try {
    const r = await fetch('https://api.aladhan.com/v1/timingsByCity?city=Giza&country=Egypt&method=5');
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    const t = {};
    PRAYERS.forEach((p) => { t[p.key] = j.data.timings[p.key].slice(0, 5); });
    const sunrise = j.data.timings.Sunrise.slice(0, 5);
    const h = j.data.date.hijri;
    const hijri = `${h.day} ${h.month.ar} ${h.year} هـ`;
    LS.set('prayer', { date: tk, timings: t, sunrise: sunrise, hijri: hijri });
    state.timings = t; state.sunrise = sunrise; state.hijri = hijri; state.timingsNote = '';
  } catch (e) {
    if (cache && cache.timings) {
      state.timings = cache.timings; state.sunrise = cache.sunrise; state.hijri = cache.hijri;
      state.timingsNote = 'مفيش نت دلوقتي، دي مواعيد آخر مرة اتسجلت.';
    } else {
      state.timings = null; state.timingsNote = 'معرفناش نجيب المواعيد. اتأكد من النت واضغط "جرب تاني".';
    }
  }
  state.loading = false;
}

/* ====== بناء الصفحات ====== */
function topbar() {
  return `<div class="topbar">
    <div class="brand">
      <div class="brand-badge">${icon('dumbbell')}</div>
      <div class="brand-txt"><b>تمريني</b><span>تمرين البيت + مواعيد الصلاة</span></div>
    </div>
    <div class="chip">الأسبوع ${currentWeek()} من ${TOTAL_WEEKS}</div>
  </div>`;
}

function heroBlock() {
  const now = new Date();
  const h = now.getHours();
  const greet = h < 12 ? 'صباح الخير يا محمود' : (h < 17 ? 'نهارك سعيد يا محمود' : 'مساء الخير يا محمود');
  const d = `${DAY_NAMES[now.getDay()]} ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`;
  return `<section class="hero">
    <div class="day">${greet}</div>
    <div class="hijri">${d}${state.hijri ? ' · ' + state.hijri : ''}</div>
    <h1>${planHeadline()}</h1>
    <p class="lead">${planLead()}</p>
  </section>`;
}

function planHeadline() {
  const done = sessions()[todayKey()];
  if (done) return 'تمام، خلصت تمرين النهاردة ✓';
  const k = PLAN[new Date().getDay()];
  if (k) return `النهاردة: ${SESSIONS[k].name}`;
  return 'النهاردة يوم راحة';
}

function planLead() {
  const done = sessions()[todayKey()];
  if (done) return 'جسمك هيرتاح ويرجع أقوى. اشرب مية ونام بدري.';
  const k = PLAN[new Date().getDay()];
  if (k) return `${SESSIONS[k].minutes} دقيقة بس. البس حاجة مريحة وابدأ.`;
  return 'الراحة جزء من التمرين. لو حاسس إنك فاضي، اتمرن تمرين خفيف.';
}

function sessionCard() {
  const k = PLAN[new Date().getDay()];
  const done = sessions()[todayKey()];
  const week = currentWeek();

  if (done) {
    const s = SESSIONS[done.key] || SESSIONS[k] || SESSIONS.A;
    return `<div class="card">
      <div class="card-head">
        <div><h3>${s.name}</h3><div class="sub">خلصت ${done.exercises} تمرين في ${done.minutes} دقيقة تقريبًا</div></div>
        <span class="tag">تم ✓</span>
      </div>
      <p class="note">عايز تعيده؟ مش مشكلة، بس متجهدش نفسك أكتر من اللازم.</p>
      <button class="btn ghost" data-act="open" data-key="${done.key}">افتح التمرين تاني</button>
    </div>`;
  }

  if (k) {
    const s = SESSIONS[k];
    const names = s.items.filter((i) => !i.name.startsWith('تسخين') && !i.name.startsWith('تبريد')).map((i) => i.name).slice(0, 4).join(' · ');
    return `<div class="card">
      <div class="card-head">
        <div><h3>تمرين النهاردة</h3><div class="sub">الأسبوع ${week} · ${s.minutes} دقيقة</div></div>
        <span class="tag">${s.short}</span>
      </div>
      <div class="session-main">
        <div class="session-icon">${icon(s.icon)}</div>
        <div>
          <div class="session-name">${s.name}</div>
          <div class="session-meta">${s.desc}</div>
        </div>
      </div>
      <p class="session-ex">${names}</p>
      <button class="btn" data-act="open" data-key="${k}">ابدأ التمرين</button>
    </div>`;
  }

  const nx = nextTrainingDay();
  return `<div class="card">
    <div class="card-head">
      <div><h3>يوم راحة</h3><div class="sub">التمرين الجاي: ${nx.dayName} — ${nx.name}</div></div>
      <span class="tag rest">راحة</span>
    </div>
    <p class="note">ممكن تتمشى نص ساعة، أو تعمل تمدد بسيط. لو مصمم تتمرن، اختار تمرين:</p>
    <div style="display:flex;gap:8px;margin-top:12px">
      ${Object.keys(SESSIONS).map((key) => `<button class="btn ghost small" data-act="open" data-key="${key}" style="flex:1">${SESSIONS[key].short}</button>`).join('')}
    </div>
  </div>`;
}

function nextTrainingDay() {
  const now = new Date();
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const k = PLAN[d.getDay()];
    if (k) return { dayName: DAY_NAMES[d.getDay()], name: SESSIONS[k].name, key: k };
  }
  return { dayName: 'السبت', name: SESSIONS.A.name, key: 'A' };
}

function prayerRows(np, withSunrise) {
  const rows = [];
  PRAYERS.forEach((p) => {
    rows.push(`<div class="prayer-row${np && np.key === p.key ? ' next' : ''}">
      <span class="pname"><i class="dot"></i>${p.ar}</span>
      <span class="ptime">${state.timings[p.key]}</span>
    </div>`);
    if (withSunrise && p.key === 'Fajr' && state.sunrise) {
      rows.push(`<div class="prayer-row"><span class="pname" style="color:#9db0cc"><i class="dot"></i>الشروق</span><span class="ptime" style="color:#9db0cc">${state.sunrise}</span></div>`);
    }
  });
  return rows.join('');
}

function prayerMini() {
  const np = nextPrayer();
  if (state.loading && !state.timings) {
    return `<div class="card"><h3>الصلاة</h3><p class="note">بنجيب مواعيد الصلاة للجيزة…</p></div>`;
  }
  if (!state.timings) {
    return `<div class="card"><h3>الصلاة</h3><p class="note">${state.timingsNote}</p>
      <button class="btn ghost" data-act="reload-prayer">جرب تاني</button></div>`;
  }
  return `<div class="card">
    <div class="card-head">
      <div><h3>الصلاة</h3><div class="sub">${LOC.city} · مواعيد النهاردة</div></div>
      <span class="tag gold">${np ? 'الجاية: ' + np.ar : ''}</span>
    </div>
    ${prayerRows(np, false)}
    ${np ? `<div class="countdown"><span>فاضل على ${np.ar}${np.tomorrow ? ' (بكرة)' : ''}</span><b id="cd">${leftText(np.at - new Date())}</b></div>` : ''}
    <button class="btn ghost" data-act="tab" data-tab="prayer">مواعيد الصلاة والقبلة</button>
  </div>`;
}

function progressMini() {
  const s = sessions();
  const total = Object.keys(s).length;
  const week = currentWeek();
  const pct = Math.round(Math.min(1, total / (week * 3)) * 100);
  return `<div class="card">
    <div class="card-head">
      <div><h3>التقدم</h3><div class="sub">الأسبوع ${week} من ${TOTAL_WEEKS}</div></div>
      <span class="tag">${total} تمرين</span>
    </div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <button class="btn ghost" data-act="tab" data-tab="progress">شوف كل الأسابيع</button>
  </div>`;
}

function todayView() {
  return `${topbar()}${heroBlock()}${sessionCard()}${prayerMini()}${progressMini()}`;
}

function prayerView() {
  const np = nextPrayer();
  const on = LS.get('remind', false) === true;
  const q = qiblaBearing();
  return `${topbar()}
  <div class="card">
    <div class="card-head">
      <div><h3>مواعيد الصلاة</h3><div class="sub">${LOC.city}، مصر · ${state.hijri || 'النهاردة'}</div></div>
      <span class="tag gold">${np ? np.ar : '—'}</span>
    </div>
    ${!state.timings ? `<p class="note">${state.loading ? 'بنجيب المواعيد…' : state.timingsNote}</p>
      <button class="btn ghost" data-act="reload-prayer">جرب تاني</button>` : `
      ${prayerRows(np, true)}
      ${np ? `<div class="countdown"><span>فاضل على ${np.ar}${np.tomorrow ? ' (بكرة)' : ''}</span><b id="cd">${leftText(np.at - new Date())}</b></div>` : ''}
      ${state.timingsNote ? `<p class="note">${state.timingsNote}</p>` : ''}
    `}
  </div>

  <div class="card">
    <h3>تنبيه قبل الصلاة</h3>
    <p class="sub">نبّهك قبل كل صلاة بـ ${REMIND_MIN} دقايق.</p>
    <div class="toggle-row">
      <div style="font-size:14px">${on ? 'التنبيه شغال ✓' : 'التنبيه مقفول'}</div>
      <div class="switch${on ? ' on' : ''}" data-act="toggle-remind" role="switch" aria-checked="${on}" tabindex="0"></div>
    </div>
    <p class="note">التنبيه بيشتغل والتطبيق مفتوح في المتصفح (تاب على الموبايل). مفيش إشعارات بتوصل والتطبيق مقفول، لأن ده محتاج سيرفر وفلوس. سيب التطبيق مفتوح في تاب وهتلاقي التنبيه في وقته.</p>
  </div>

  <div class="card">
    <h3>اتجاه القبلة</h3>
    <p class="sub">من ${LOC.city}، القبلة على ${q}° من الشمال (يعني بين الشرق والجنوب).</p>
    <div class="compass-wrap">
      <div class="compass">
        <span class="n">ش</span><span class="s">ج</span>
        <div class="needle" style="transform:rotate(${q}deg)"></div>
        <div class="center"></div>
      </div>
      <div>
        <div class="qibla-num">${q}°</div>
        <p class="note">افتح بوصلة الموبايل، خلي مؤشر الشمال على ٠، ولف لحد ما توصل ${q}° — ده اتجاه الكعبة.</p>
      </div>
    </div>
  </div>`;
}

function weekCounts() {
  const start = getStart();
  const s = sessions();
  const counts = new Array(TOTAL_WEEKS).fill(0);
  Object.keys(s).forEach((k) => {
    const d = new Date(k + 'T00:00:00');
    const days = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 86400000);
    const w = Math.floor(days / 7) + 1;
    if (w >= 1 && w <= TOTAL_WEEKS) counts[w - 1]++;
  });
  return counts;
}

function progressView() {
  const counts = weekCounts();
  const total = counts.reduce((a, b) => a + b, 0);
  const week = currentWeek();
  const goal = TOTAL_WEEKS * 3;
  const pct = Math.round(Math.min(1, total / goal) * 100);
  const rows = counts.map((c, i) => {
    const w = i + 1;
    const cls = w === week ? 'current' : (w > week ? 'future' : '');
    const pips = [0, 1, 2].map((n) => `<span class="pip${n < c ? ' done' : ''}"></span>`).join('');
    return `<div class="week-row ${cls}"><span class="wl">الأسبوع ${w}</span><span class="wd">${pips}</span></div>`;
  }).join('');
  return `${topbar()}
  <div class="card">
    <h3>تقدمك</h3>
    <div class="big-stat"><b>${total}</b><span>تمرين من ${goal} في ${TOTAL_WEEKS} أسابيع</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <p class="note">٣ تمارين في الأسبوع. مش لازم تكون كامل، المهم متسيبش أسبوع كامل من غير تمرين.</p>
  </div>
  <div class="card">
    <h3>الأسابيع</h3>
    <p class="sub">كل نقطة خضراء = تمرين خلصته.</p>
    <div class="weeks">${rows}</div>
    <button class="btn ghost" data-act="reset" style="margin-top:16px">ابدأ من الأول (مسح التقدم)</button>
  </div>`;
}

function sessionView() {
  const key = state.sessionKey;
  const s = SESSIONS[key];
  const week = currentWeek();
  const items = s.items;
  const doneCount = Object.keys(state.done).length;
  const pct = Math.round((doneCount / items.length) * 100);
  return `<div class="run-head">
    <button class="back" data-act="back">→</button>
    <div style="flex:1">
      <div style="font-size:18px;font-weight:800">${s.name}</div>
      <div class="sub" style="font-size:13px;color:var(--muted)">الأسبوع ${week} · ${items.length} تمرين · ${s.minutes} دقيقة</div>
    </div>
    <span class="tag">${doneCount}/${items.length}</span>
  </div>
  <div class="bar" style="margin-bottom:14px"><i style="width:${pct}%"></i></div>
  ${items.map((it, i) => {
    const done = state.done[i];
    const extra = it.extra ? it.extra(week) : '';
    const rest = restOf(it, week);
    return `<div class="ex${done ? ' done' : ''}">
      <div class="ex-top">
        <div class="ex-name">${i + 1}. ${it.name}</div>
        <div class="ex-target">${targetOf(it, week)}</div>
      </div>
      <p class="ex-how">${it.how}</p>
      ${extra ? `<p class="ex-how" style="color:#f6c453">${extra}</p>` : ''}
      <div class="ex-foot">
        <span class="ex-rest">${rest > 0 ? 'راحة ' + rest + ' ثانية بين السِتات' : 'من غير راحة'}</span>
        <button class="ex-btn${done ? ' undo' : ''}" data-act="${done ? 'undo' : 'mark'}" data-i="${i}">
          ${done ? 'رجعته' : 'تم'}
        </button>
      </div>
    </div>`;
  }).join('')}
  <button class="btn" data-act="finish">خلصت التمرين كله</button>
  <button class="btn ghost" data-act="back">رجوع</button>`;
}

/* ====== الرسم ====== */
function render() {
  const v = $('#view');
  if (state.view === 'session') v.innerHTML = sessionView();
  else if (state.tab === 'prayer') v.innerHTML = prayerView();
  else if (state.tab === 'progress') v.innerHTML = progressView();
  else v.innerHTML = todayView();
  document.body.classList.toggle('in-session', state.view === 'session');
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', state.view !== 'session' && t.dataset.tab === state.tab);
  });
}

/* ====== الجلسة ====== */
function openSession(key) {
  state.sessionKey = key;
  state.view = 'session';
  state.done = {};
  state.startedAt = Date.now();
  render();
  window.scrollTo(0, 0);
}

function startRest(seconds) {
  if (!seconds) return;
  state.rest.left = seconds;
  const box = $('#rest');
  box.hidden = false;
  $('#rest-time').textContent = fmt(seconds);
  clearInterval(state.rest.timer);
  state.rest.timer = setInterval(() => {
    state.rest.left -= 1;
    $('#rest-time').textContent = fmt(Math.max(0, state.rest.left));
    if (state.rest.left <= 0) {
      stopRest();
      beep();
      showToast('الراحة خلصت، كمّل التمرين');
    }
  }, 1000);
}

function stopRest() {
  clearInterval(state.rest.timer);
  state.rest.timer = null;
  $('#rest').hidden = true;
}

function finishSession() {
  const key = state.sessionKey;
  const s = SESSIONS[key];
  const count = Object.keys(state.done).length;
  const mins = Math.max(1, Math.round((Date.now() - (state.startedAt || Date.now())) / 60000));
  const all = sessions();
  all[todayKey()] = { key: key, exercises: count, minutes: mins };
  LS.set('sessions', all);
  stopRest();
  state.view = 'today';
  state.tab = 'today';
  state.sessionKey = null;
  render();
  window.scrollTo(0, 0);
  showToast(`تمام يا محمود! سجلنا ${s.name} — ${count} تمرين في ${mins} دقيقة`);
}

/* ====== الأحداث ====== */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  if (act === 'tab') {
    state.tab = el.dataset.tab;
    state.view = state.tab;
    render();
    window.scrollTo(0, 0);
  } else if (act === 'open') {
    openSession(el.dataset.key);
  } else if (act === 'back') {
    state.view = 'today';
    state.tab = 'today';
    render();
  } else if (act === 'mark') {
    const i = Number(el.dataset.i);
    state.done[i] = true;
    const item = SESSIONS[state.sessionKey].items[i];
    render();
    startRest(restOf(item, currentWeek()));
  } else if (act === 'undo') {
    delete state.done[Number(el.dataset.i)];
    render();
  } else if (act === 'skip-rest') {
    stopRest();
  } else if (act === 'finish') {
    finishSession();
  } else if (act === 'reload-prayer') {
    state.loading = true;
    render();
    loadPrayers(true).then(() => { render(); if (state.timings) showToast('المواعيد اتحدثت'); });
  } else if (act === 'toggle-remind') {
    const on = LS.get('remind', false) === true;
    if (on) { LS.set('remind', false); render(); showToast('التنبيه اتقفل'); return; }
    if (!('Notification' in window)) {
      LS.set('remind', true); render();
      showToast('المتصفح ده مش بيدعم الإشعارات، بس هنبهك جوه الصفحة', true);
      return;
    }
    Notification.requestPermission().then((p) => {
      LS.set('remind', true);
      render();
      if (p === 'granted') showToast('التنبيه شغال، هتلاقي إشعار قبل كل صلاة');
      else showToast('المتصفح رفض الإشعارات. هنبهك جوه الصفحة بصوت.', true);
    }).catch(() => {
      LS.set('remind', true); render(); showToast('التنبيه شغال جوه الصفحة', true);
    });
  } else if (act === 'reset') {
    if (confirm('متأكد إنك عايز تمسح كل التقدم وتبدأ من الأسبوع الأول؟')) {
      LS.set('sessions', {}); LS.set('start', null); LS.set('start', dateKey(startOfWeek(new Date())));
      render(); showToast('مسحنا التقدم. يلا نبدأ من جديد');
    }
  }
});

/* ====== التشغيل ====== */
let lastNext = '';
function tick() {
  const np = nextPrayer();
  const cd = document.getElementById('cd');
  if (np && cd) cd.textContent = leftText(np.at - new Date());
  const id = np ? np.key + np.at.toDateString() : '';
  if (id && id !== lastNext) {
    lastNext = id;
    if (state.view !== 'session') render();
  }
  maybeRemind();
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { tick(); }
});

const params = new URLSearchParams(location.search);
if (params.get('tab')) { state.tab = params.get('tab'); state.view = state.tab; }
if (params.get('session')) { openSession(params.get('session')); }
else render();

loadPrayers(false).then(() => { render(); tick(); });
setInterval(tick, 1000);
