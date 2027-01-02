/* ============================================================
   views.js · today, prayer and progress
   Each view is a plain object: render() -> html, then optional
   mount / unmount / tick / action. The router in app.js owns
   swapping them, so no view touches the document directly.
   ============================================================ */

import { store } from './store.js?v=5';
import {
  SESSIONS, SCHEDULE, SCHEDULE_LABEL, TOTAL_WEEKS, currentWeek, sessionFor, nextTraining,
  targetFor, weekFocus
} from './programme.js?v=5';
import {
  LOC, PRAYERS, REMIND_MIN, cached, isFresh, loadTimings, nextPrayer, todayTimes,
  qibla, maybeRemind
} from './prayer.js?v=5';
import {
  $, $$, icon, esc, toast, beep, haptic, humanLeft, longDate, greeting, todayKey,
  fromKey, askNotifications, DAY_NAMES
} from './ui.js?v=5';
import {
  compact, fmtWeight, bestByExercise, muscleVolume, e1rmSeries, lineChart, muscleLabel
} from './tracker.js?v=5';
import { startSession } from './session.js?v=5';
import { routineOf } from './routines.js?v=5';

/* ---- shared pieces ------------------------------------------ */

function topbar(state) {
  const week = currentWeek(state.programmeStart);
  return `<header class="topbar">
    <div class="brand">
      <div class="brand__mark">${icon('dumbbell')}</div>
      <div>
        <div class="brand__name">تمريني</div>
        <div class="brand__sub">تمرين البيت · مواعيد الصلاة</div>
      </div>
    </div>
    <span class="chip chip--accent">الأسبوع ${week} / ${TOTAL_WEEKS}</span>
  </header>`;
}

function sessionProgress(state, session) {
  const week = currentWeek(state.programmeStart);
  const target = session.exercises.reduce((n, ex) => n + targetFor(ex, week).sets, 0);
  return { week, sets: target };
}

function prayerRows(timings, now, { withSunrise = false } = {}) {
  if (!timings) return '';
  const next = nextPrayer(timings, now);
  return todayTimes(timings, now).map((p) => {
    const isNext = next && next.key === p.key && !next.tomorrow;
    const cls = isNext ? ' prayer-row--next' : (p.past ? ' prayer-row--past' : '');
    const row = `<div class="prayer-row${cls}">
      <span class="prayer-row__name"><i class="dot"></i>${esc(p.ar)}</span>
      <span class="prayer-row__time num">${esc(p.time)}</span>
    </div>`;
    if (withSunrise && p.key === 'Fajr' && cached()?.sunrise) {
      const rise = todayTimes({ Sunrise: cached().sunrise, Fajr: '00:00', Dhuhr: '00:00', Asr: '00:00', Maghrib: '00:00', Isha: '00:00' }, now);
      const risePast = new Date(now.getFullYear(), now.getMonth(), now.getDate(),
        Number(cached().sunrise.slice(0, 2)), Number(cached().sunrise.slice(3, 5))) <= now;
      return row + `<div class="prayer-row${risePast ? ' prayer-row--past' : ''}">
        <span class="prayer-row__name"><i class="dot"></i>الشروق</span>
        <span class="prayer-row__time num">${esc(cached().sunrise)}</span>
      </div>`;
    }
    return row;
  }).join('');
}

function weekCounts(state) {
  const counts = new Array(TOTAL_WEEKS).fill(0);
  for (const day of Object.keys(state.sessions)) {
    const d = fromKey(day);
    const idx = Math.floor((d - fromKey(state.programmeStart)) / 86400000 / 7);
    if (idx >= 0 && idx < TOTAL_WEEKS) counts[idx] += 1;
  }
  return counts;
}

function stats(state) {
  const days = Object.keys(state.sessions);
  const minutes = days.reduce((n, d) => n + (state.sessions[d].minutes || 0), 0);
  const week = currentWeek(state.programmeStart);
  const thisWeek = weekCounts(state)[week - 1] || 0;
  return { total: days.length, minutes, week, thisWeek };
}

/* ============================================================
   TODAY
   ============================================================ */
export const todayView = {
  name: 'today',

  render() {
    const state = store.state;
    const now = new Date();
    const key = sessionFor(now);
    const done = state.sessions[todayKey()];
    const week = currentWeek(state.programmeStart);

    let headline;
    let lead;
    if (done) {
      headline = 'تمام، خلصت النهاردة ✓';
      lead = 'جسمك هيرتاح ويرجع أقوى. اشرب مية ونام بدري.';
    } else if (key) {
      headline = `النهاردة: ${SESSIONS[key].name}`;
      lead = `${SESSIONS[key].minutes} دقيقة بس. البس حاجة مريحة وابدأ.`;
    } else {
      headline = 'النهاردة يوم راحة';
      lead = 'الراحة جزء من التمرين. لو حاسس إنك فاضي، اتمرن تمرين خفيف.';
    }

    return `<div class="view">
      ${topbar(state)}

      <section class="hero fade-in">
        <div class="hero__greet">${esc(greeting(now))} يا محمود</div>
        <h1 class="hero__title">${esc(headline)}</h1>
        <div class="hero__meta">
          <span>${esc(longDate(now))}</span>
          ${cached()?.hijri ? `<span>·</span><span>${esc(cached().hijri)}</span>` : ''}
        </div>
        <p class="hero__lead">${esc(lead)}</p>
      </section>

      ${state.routines.active && state.routines.active !== 'home'
        ? routineCard(state)
        : sessionCard(state, key, done, week)}
      ${prayerMini(state, now)}
      ${progressMini(state)}
    </div>`;
  },

  action(act, el) {
    if (act === 'start-routine') {
      startSession({ routineId: store.state.routines.active });
      return true;
    }
    if (act === 'start') {
      if (store.state.active) { location.hash = '#/session'; return true; }
      const key = el.dataset.key || sessionFor(new Date()) || 'A';
      const idx = ['A', 'B', 'C'].indexOf(key);
      startSession({ routineId: 'home', dayIndex: idx >= 0 ? idx : 0 });
      return true;
    }
    if (act === 'reload-prayer') { refreshPrayer(); return true; }
    return false;
  },

  tick() {
    const state = store.state;
    const node = $('#cd-mini');
    if (!node) return;
    const timings = state.prayer?.timings;
    if (!timings) return;
    const np = nextPrayer(timings);
    node.textContent = np ? humanLeft(np.at - new Date()) : '—';
    maybeRemind();
  },

  mount() { this.tick(); }
};

function routineCard(state) {
  const r = routineOf(state.routines.active);
  const last = state.lastDay?.[r.id];
  const idx = typeof last === 'number' ? (last + 1) % r.days.length : 0;
  const d = r.days[idx];
  return `<section class="card fade-in">
    <div class="card-head">
      <div>
        <div class="h2">${esc(d.name)}</div>
        <div class="sub">${esc(r.name)} · ${d.exercises.length} تمرين</div>
      </div>
      <span class="chip chip--accent">${esc(r.tag || '')}</span>
    </div>
    <div class="session__list" style="margin-top:var(--space-4)">${d.exercises.slice(0, 4).map((e) => `<span>${esc(e.name)}</span>`).join('')}${d.exercises.length > 4 ? `<span>+${d.exercises.length - 4}</span>` : ''}</div>
    <button class="btn btn--primary btn--lg btn--block" style="margin-top:var(--space-4)" data-act="start-routine">${icon('play')} ابدأ التمرين</button>
    <button class="btn btn--quiet btn--block btn--sm" style="margin-top:var(--space-2)" data-act="tab" data-tab="routines">غيّر الخطة</button>
  </section>`;
}

function sessionCard(state, key, done, week) {
  if (done) {
    const s = SESSIONS[done.sessionKey] || SESSIONS[key] || SESSIONS.A;
    return `<section class="card card--accent fade-in">
      <div class="card-head">
        <div>
          <div class="h2">${esc(s.name)}</div>
          <div class="sub">${done.exercises} تمرين · ${done.minutes} دقيقة تقريبًا</div>
        </div>
        <span class="chip chip--success"><i class="dot"></i>تم</span>
      </div>
      <div class="session__done" style="margin-top:var(--space-4)">${icon('check')} سجلنا النهاردة في الأسبوع ${week}</div>
      <button class="btn btn--ghost btn--block" style="margin-top:var(--space-4)" data-act="start" data-key="${esc(done.sessionKey || 'A')}">افتح التمرين تاني</button>
    </section>`;
  }

  if (key) {
    const s = SESSIONS[key];
    const { sets } = sessionProgress(state, s);
    const live = state.active && (state.active.dayId === key || state.active.sessionKey === key) ? state.active : null;
    const liveSets = live ? Object.values(live.entries || {}).reduce((n, arr) => n + arr.filter((r) => r.done).length, 0) : 0;
    const names = s.exercises.filter((e) => e.kind !== 'warmup' && e.kind !== 'cooldown').map((e) => e.name);
    return `<section class="card fade-in">
      <div class="session">
        <div class="session__top">
          <div class="session__icon">${icon(s.icon)}</div>
          <div style="flex:1">
            <div class="session__name">${esc(s.name)}</div>
            <div class="session__desc">${esc(s.desc)}</div>
          </div>
        </div>
        <div class="session__list">${names.slice(0, 4).map((n) => `<span>${esc(n)}</span>`).join('')}${names.length > 4 ? `<span>+${names.length - 4}</span>` : ''}</div>
        <div class="row row--between tiny muted">
          <span>${s.exercises.length} تمرين · ${sets} سِت</span>
          <span>${s.minutes} دقيقة</span>
        </div>
        <button class="btn btn--primary btn--lg btn--block" data-act="start" data-key="${esc(key)}">
          ${icon('play')} ${live ? `كمّل التمرين (${liveSets} سِت اتسجلوا)` : 'ابدأ التمرين'}
        </button>
      </div>
    </section>`;
  }

  const nx = nextTraining(new Date());
  return `<section class="card fade-in">
    <div class="card-head">
      <div>
        <div class="h2">يوم راحة</div>
        <div class="sub">التمرين الجاي: ${esc(DAY_NAMES[nx.date.getDay()])} — ${esc(nx.session.name)}</div>
      </div>
      <span class="chip"><i class="dot"></i>راحة</span>
    </div>
    <p class="hero__lead" style="font-size:var(--text-sm)">ممكن تتمشى نص ساعة، أو تعمل تمدد بسيط. لو مصمم تتمرن، اختار تمرين:</p>
    <div class="row" style="margin-top:var(--space-4)">
      ${Object.keys(SESSIONS).map((k) => `<button class="btn btn--ghost btn--sm" style="flex:1" data-act="start" data-key="${k}">${esc(SESSIONS[k].short)}</button>`).join('')}
    </div>
  </section>`;
}

function prayerMini(state, now) {
  const timings = state.prayer?.timings;
  if (!timings) {
    return `<section class="card fade-in">
      <div class="card-head"><div class="h2">الصلاة</div><span class="chip">${esc(LOC.city)}</span></div>
      <p class="muted tiny" style="margin-top:var(--space-3)">معرفناش نجيب المواعيد. اتأكد من النت واضغط جرب تاني.</p>
      <button class="btn btn--ghost btn--sm" style="margin-top:var(--space-4)" data-act="reload-prayer">${icon('refresh')} جرب تاني</button>
    </section>`;
  }
  const np = nextPrayer(timings, now);
  return `<section class="card fade-in">
    <div class="card-head">
      <div class="h2">الصلاة</div>
      <span class="chip chip--info">${esc(LOC.city)}</span>
    </div>
    <div class="countdown">
      <span class="countdown__label">فاضل على ${esc(np ? np.ar : '')}${np?.tomorrow ? ' (بكرة)' : ''}</span>
      <b class="countdown__value" id="cd-mini">—</b>
    </div>
    <div style="margin-top:var(--space-3)">${prayerRows(timings, now)}</div>
    <button class="btn btn--ghost btn--block btn--sm" style="margin-top:var(--space-4)" data-act="tab" data-tab="prayer">القبلة والتنبيه</button>
  </section>`;
}

function progressMini(state) {
  const s = stats(state);
  const counts = weekCounts(state);
  const pips = counts.slice(0, TOTAL_WEEKS).map((c, i) => `<div class="week-row ${i + 1 === s.week ? 'week-row--current' : (i + 1 > s.week ? 'week-row--future' : '')}">
      <span class="week-row__label">الأسبوع ${i + 1}</span>
      <span class="pips">${[0, 1, 2].map((n) => `<span class="pip${n < c ? ' pip--done' : ''}"></span>`).join('')}</span>
      <span class="week-row__count">${c}/3</span>
    </div>`).join('');
  return `<section class="card fade-in">
    <div class="card-head">
      <div class="h2">التقدم</div>
      <span class="chip">${s.total} تمرين</span>
    </div>
    <div class="stat-grid" style="margin:var(--space-4) 0">
      <div class="stat"><span class="stat__value num">${s.thisWeek}/3</span><span class="stat__label">الأسبوع ده</span></div>
      <div class="stat"><span class="stat__value num">${s.total}</span><span class="stat__label">إجمالي التمارين</span></div>
      <div class="stat"><span class="stat__value num">${s.minutes}</span><span class="stat__label">دقيقة تمرين</span></div>
    </div>
    <div class="week-grid">${pips}</div>
  </section>`;
}

/* ============================================================
   PRAYER
   ============================================================ */
export const prayerView = {
  name: 'prayer',

  render() {
    const state = store.state;
    const now = new Date();
    const timings = state.prayer?.timings;
    const np = timings ? nextPrayer(timings, now) : null;
    const q = qibla();
    const on = !!state.settings.reminder;
    const stale = timings && !isFresh();

    return `<div class="view">
      ${topbar(state)}

      <section class="card fade-in">
        <div class="card-head">
          <div>
            <div class="h2">مواعيد الصلاة</div>
            <div class="sub">${esc(LOC.city)}، مصر${cached()?.hijri ? ' · ' + esc(cached().hijri) : ''}</div>
          </div>
          <button class="icon-btn" data-act="reload-prayer" aria-label="تحديث المواعيد">${icon('refresh')}</button>
        </div>
        ${timings ? `
          <div class="countdown">
            <span class="countdown__label">فاضل على ${esc(np ? np.ar : '')}${np?.tomorrow ? ' (بكرة)' : ''}</span>
            <b class="countdown__value" id="cd-main">—</b>
          </div>
          <div style="margin-top:var(--space-3)">${prayerRows(timings, now, { withSunrise: true })}</div>
          ${stale ? `<p class="tiny faint" style="margin-top:var(--space-3)">مفيش نت دلوقتي، دي مواعيد آخر مرة اتسجلت (${esc(cached().date)}).</p>` : ''}
        ` : `<p class="muted" style="margin-top:var(--space-4)">بنجيب مواعيد النهاردة… لو مفيش نت، اضغط تحديث لما النت يرجع.</p>`}
      </section>

      <section class="card fade-in">
        <div class="card-head">
          <div>
            <div class="h2">تنبيه قبل الصلاة</div>
            <div class="sub">قبل كل صلاة بـ ${REMIND_MIN} دقايق</div>
          </div>
          <div class="switch" role="switch" tabindex="0" aria-checked="${on}" aria-label="تنبيه الصلاة" data-act="toggle-remind"></div>
        </div>
        <p class="tiny faint" style="margin-top:var(--space-4);line-height:1.7">
          التنبيه بيشتغل والتطبيق مفتوح في تاب على الموبايل (ولو ضفته للشاشة الرئيسية وسبته مفتوح).
          مفيش إشعار بيوصل والتطبيق مقفول، لأن ده محتاج سيرفر. سيب التطبيق مفتوح وهتلاقي التنبيه في وقته.
        </p>
      </section>

      <section class="card fade-in">
        <div class="h2">اتجاه القبلة</div>
        <div class="compass-wrap">
          <div class="compass" style="--qibla:${q}deg">
            <span class="compass__n">ش</span>
            <span class="compass__s">ج</span>
            <div class="compass__needle"></div>
            <div class="compass__hub"></div>
          </div>
          <div>
            <div class="qibla-num">${q}°</div>
            <p class="tiny faint" style="margin-top:var(--space-2);line-height:1.7">
              من ${esc(LOC.city)}، القبلة على ${q}° من الشمال (بين الشرق والجنوب).
              افتح بوصلة الموبايل وخلي مؤشر الشمال على 0، ولف لحد ${q}°.
            </p>
          </div>
        </div>
      </section>
    </div>`;
  },

  async action(act) {
    if (act === 'reload-prayer') { refreshPrayer(); return true; }
    if (act === 'toggle-remind') {
      const on = !!store.state.settings.reminder;
      if (on) {
        store.update((s) => { s.settings.reminder = false; });
        toast('التنبيه اتقفل');
        return true;
      }
      const permission = await askNotifications();
      store.update((s) => { s.settings.reminder = true; });
      if (permission === 'granted') toast('التنبيه شغال — هتلاقي إشعار قبل كل صلاة');
      else toast('هنبهك جوه الصفحة بصوت، لأن المتصفح مش سامح بإشعارات', { warn: true });
      return true;
    }
    return false;
  },

  tick() {
    const state = store.state;
    const timings = state.prayer?.timings;
    const node = $('#cd-main');
    if (!node || !timings) return;
    const np = nextPrayer(timings);
    node.textContent = np ? humanLeft(np.at - new Date()) : '—';
    maybeRemind();
  },

  mount() { this.tick(); }
};

/* ============================================================
   PROGRESS
   ============================================================ */
/* Personal records, estimated 1RM and volume per muscle, all from the logged sets. */
function recordsSection(state) {
  const logs = state.logs || [];
  if (!logs.length) {
    return `<section class="card fade-in">
      <div class="h2">سجلاتك</div>
      <p class="muted tiny" style="margin-top:var(--space-2)">أول ما تسجل أول سِت، هنا هتلاقي أرقامك القياسية وأقصى وزن تقديري لكل تمرين.</p>
    </section>`;
  }
  const best = bestByExercise(logs).slice(0, 6);
  const muscles = muscleVolume(logs, 30).slice(0, 6);
  const top = best[0];
  const series = top ? e1rmSeries(logs, top.exId) : [];
  const maxMus = Math.max(1, ...muscles.map((m) => m.volume));

  const recRows = best.map((b) => `<div class="rec__row">
      <div class="rec__name">${esc(b.name || '')}<span>${esc(muscleLabel(b.muscle))}</span></div>
      <div class="rec__nums"><b class="num">${fmtWeight(b.weight)} × ${b.reps}</b><span class="num">1RM ${Math.round(b.e1rm)}</span></div>
    </div>`).join('');

  const musRows = muscles.map((m) => `<div class="mus__row">
      <span class="mus__label">${esc(muscleLabel(m.muscle))}</span>
      <span class="mus__bar"><i style="width:${Math.max(4, Math.round((m.volume / maxMus) * 100))}%"></i></span>
      <span class="mus__val num">${compact(m.volume)}</span>
    </div>`).join('');

  return `
    <section class="card fade-in">
      <div class="card-head">
        <div class="h2">سجلاتك</div>
        <span class="chip">أفضل سِت</span>
      </div>
      <div class="rec">${recRows}</div>
      <p class="tiny faint" style="margin-top:var(--space-3)">الـ1RM تقدير من أحسن سِت سجلته، مش تجربة حقيقية.</p>
    </section>

    ${series.length > 1 ? `<section class="card fade-in">
      <div class="card-head">
        <div>
          <div class="h2">تطور ${esc(top.name || '')}</div>
          <div class="sub">أقصى وزن تقديري · ${series.length} تمرين</div>
        </div>
        <span class="chip chip--accent">${Math.round(series[series.length - 1].value)} كجم</span>
      </div>
      <div class="chart-wrap">${lineChart(series)}</div>
    </section>` : ''}

    ${muscles.length ? `<section class="card fade-in">
      <div class="card-head">
        <div class="h2">الحجم لكل عضلة</div>
        <span class="chip">30 يوم</span>
      </div>
      <div class="mus">${musRows}</div>
    </section>` : ''}`;
}

export const progressView = {
  name: 'progress',

  render() {
    const state = store.state;
    const s = stats(state);
    const counts = weekCounts(state);
    const goal = TOTAL_WEEKS * 3;
    const pct = Math.min(100, Math.round((s.total / goal) * 100));

    const rows = counts.map((c, i) => {
      const w = i + 1;
      const cls = w === s.week ? 'week-row--current' : (w > s.week ? 'week-row--future' : '');
      const pips = [0, 1, 2].map((n) => `<span class="pip${n < c ? ' pip--done' : ''}"></span>`).join('');
      return `<div class="week-row ${cls}">
        <span class="week-row__label">الأسبوع ${w}</span>
        <span class="pips">${pips}</span>
        <span class="week-row__count">${c}/3</span>
      </div>`;
    }).join('');

    return `<div class="view">
      ${topbar(state)}

      <section class="card fade-in">
        <div class="card-head">
          <div>
            <div class="h2">تقدمك في 8 أسابيع</div>
            <div class="sub">${weekFocus(s.week)}</div>
          </div>
          <span class="chip chip--accent">${pct}%</span>
        </div>
        <div class="stat-grid" style="margin:var(--space-4) 0">
          <div class="stat"><span class="stat__value num">${s.total}</span><span class="stat__label">تمرين خلصته</span></div>
          <div class="stat"><span class="stat__value num">${s.minutes}</span><span class="stat__label">دقيقة</span></div>
          <div class="stat"><span class="stat__value num">${s.thisWeek}/3</span><span class="stat__label">الأسبوع ده</span></div>
        </div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <p class="tiny faint" style="margin-top:var(--space-3)">${s.total} تمرين من ${goal} في ${TOTAL_WEEKS} أسابيع.</p>
      </section>

      <section class="card fade-in">
        <div class="card-head">
          <div class="h2">الأسابيع</div>
          <span class="chip">${esc(SCHEDULE_LABEL || 'السبت · الاتنين · الأربع')}</span>
        </div>
        <div class="week-grid" style="margin-top:var(--space-4)">${rows}</div>
        <div class="week-legend">
          <span><i class="dot" style="background:var(--success);display:inline-block;margin-inline-end:6px"></i>تمرين خلصته</span>
          <span><i class="dot" style="background:var(--surface-3);display:inline-block;margin-inline-end:6px"></i>لسه</span>
        </div>
      </section>

      ${recordsSection(state)}

      <section class="card fade-in">
        <div class="card-head">
          <div>
            <div class="h2">بياناتي</div>
            <div class="sub" id="storage-line">كل حاجة محفوظة على التليفون</div>
          </div>
          <span class="chip" id="storage-chip">محلي</span>
        </div>
        <p class="muted tiny" style="margin:var(--space-3) 0 var(--space-4)">نزّل نسخة من كل حاجة عندك — التمارين، السِتات، أرقامك القياسية، وإعداداتك — في ملف واحد. لو التليفون ضاع أو المتصفح اتمسح، ترجّعها من الملف ده.</p>
        <button class="btn btn--primary btn--block" data-act="export-data">نزّل نسخة من بياناتي</button>
        <button class="btn btn--ghost btn--block" style="margin-top:var(--space-2)" data-act="import-data">رجّع من ملف</button>
        <input type="file" id="import-file" accept="application/json,.json" hidden>
        <button class="btn btn--ghost btn--block" style="margin-top:var(--space-2)" data-act="keep-data">خلّي المتصفح يحتفظ بيها</button>
      </section>

      <section class="card fade-in">
        <div class="h2">إعادة الضبط</div>
        <p class="tiny faint" style="margin:var(--space-2) 0 var(--space-4)">لو عايز تبدأ الـ8 أسابيع من أول وجديد، ده بيمسح التقدم المسجل بس.</p>
        <button class="btn btn--danger btn--block" data-act="reset">ابدأ من الأول</button>
      </section>
    </div>`;
  },

  mount() {
    const input = document.getElementById('import-file');
    if (input && !input.dataset.wired) {
      input.dataset.wired = '1';
      input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        if (!file) return;
        const text = await file.text();
        const res = store.importJSON(text);
        if (res.ok) {
          toast(`رجعت ${res.logs} سِت من ${res.sessions} تمرين`);
          location.hash = '#/today';
          setTimeout(() => { location.hash = '#/progress'; }, 60);
        } else {
          toast(res.reason || 'الملف مش مقروء');
        }
        input.value = '';
      });
    }
    const line = document.getElementById('storage-line');
    const chip = document.getElementById('storage-chip');
    store.storageInfo().then((info) => {
      if (!info || !line) return;
      const mb = info.usage ? Math.max(1, Math.round(info.usage / 1024 / 1024 * 10) / 10) : 0;
      line.textContent = info.persisted
        ? `المتصفح وافق يحتفظ بيها · ${mb ? mb + ' ميجا' : 'حجم صغير'}`
        : 'محفوظة على التليفون، بس المتصفح ممكن يمسحها لو المساحة قلت';
      if (chip) {
        chip.textContent = info.persisted ? 'محمي' : 'محلي';
        chip.classList.toggle('chip--accent', !!info.persisted);
      }
    });
  },

  action(act) {
    if (act === 'export-data') {
      const blob = new Blob([store.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tamrini-backup-${todayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast('نزّلنا نسخة من بياناتك');
      return true;
    }
    if (act === 'import-data') {
      document.getElementById('import-file')?.click();
      return true;
    }
    if (act === 'keep-data') {
      store.persist().then((res) => {
        toast(res === 'granted' ? 'تمام، المتصفح هيحتفظ ببياناتك' : 'المتصفح رفض دلوقتي — جرّب تاني بعد شوية');
        const line = document.getElementById('storage-line');
        if (line && res === 'granted') line.textContent = 'المتصفح وافق يحتفظ بيها';
      });
      return true;
    }
    if (act === 'reset') {
      if (confirm('متأكد؟ هتمسح كل التقدم ونبدأ الأسبوع الأول من جديد.')) {
        store.resetProgress();
        toast('مسحنا التقدم. يلا نبدأ من جديد');
        location.hash = '#/today';
        return true;
      }
      return true;
    }
    return false;
  }
};

/* ---- shared action ------------------------------------------ */
let refreshing = false;
async function refreshPrayer() {
  if (refreshing) return;
  refreshing = true;
  const result = await loadTimings({ force: true });
  refreshing = false;
  if (result.timings) toast(result.stale ? 'المواعيد من آخر مرة — النت مش راضي يشتغل' : 'المواعيد اتحدثت', { warn: !!result.stale });
  else toast('معرفناش نجيب المواعيد. جرب تاني بعد شوية', { warn: true });
  window.dispatchEvent(new CustomEvent('tamrini:rerender'));
}

export { refreshPrayer };
