/* ============================================================
   trackerViews.js · history, post-workout summary, routines
   ============================================================ */

import { store } from './store.js?v=5';
import { ROUTINES, TM_LABELS, routineOf } from './routines.js?v=5';
import {
  sessionsFrom, weeklyVolume, muscleVolume, bestByExercise, barChart, lineChart,
  e1rmSeries, compact, fmtWeight, muscleLabel, sessionStats
} from './tracker.js?v=5';
import { $, icon, esc, toast, longDate, fromKey, humanLeft } from './ui.js?v=5';
import { startSession } from './session.js?v=5';

const PERIODS = [
  { id: 'month', label: 'الشهر', days: 30 },
  { id: 'quarter', label: '3 شهور', days: 90 },
  { id: 'year', label: 'السنة', days: 365 },
  { id: 'all', label: 'الكل', days: 3650 }
];

function inPeriod(dateStr, days) {
  return new Date(`${dateStr}T00:00:00`) >= new Date(Date.now() - days * 86400000);
}

function emptyState() {
  return `<section class="card empty">
    <div class="empty__icon">${icon('dumbbell')}</div>
    <div class="h2">لسه مفيش سِت مسجل</div>
    <p class="muted tiny" style="margin-top:var(--space-2)">أول ما تسجل أول سِت، الحجم والأرقام القياسية والتاريخ كله هيظهر هنا.</p>
    <button class="btn btn--primary btn--block" style="margin-top:var(--space-4)" data-act="start">ابدأ تمرين</button>
  </section>`;
}

/* ============================================================
   HISTORY — Logr's workout history screen
   ============================================================ */
export const historyView = {
  name: 'history',

  render() {
    const state = store.state;
    const period = state.ui.historyPeriod || 'month';
    const days = PERIODS.find((p) => p.id === period)?.days || 30;
    const logs = state.logs.filter((l) => inPeriod(l.date, days));
    const all = sessionsFrom(state.logs);
    const shown = sessionsFrom(logs);

    const totalVolume = Math.round(shown.reduce((n, s) => n + s.volume, 0));
    const prevFrom = new Date(Date.now() - days * 2 * 86400000);
    const prevTo = new Date(Date.now() - days * 86400000);
    const prevVolume = Math.round(state.logs.reduce((n, l) => {
      const d = new Date(`${l.date}T00:00:00`);
      return d >= prevFrom && d < prevTo ? n + (Number(l.weight) || 0) * (Number(l.reps) || 0) : n;
    }, 0));
    const delta = prevVolume ? Math.round(((totalVolume - prevVolume) / prevVolume) * 100) : null;
    const minutes = shown.reduce((n, s) => n + (state.sessions[s.date]?.minutes || 0), 0);
    const weeks = weeklyVolume(state.logs, 8);

    if (!all.length) return `<div class="view">${topbar(state)}${emptyState()}</div>`;

    return `<div class="view">
      ${topbar(state)}

      <div class="seg">${PERIODS.map((p) => `<button class="seg__item${p.id === period ? ' is-on' : ''}" data-act="period" data-v="${p.id}">${p.label}</button>`).join('')}</div>

      <section class="card card--dark fade-in">
        <div class="vol-head">
          <div>
            <div class="vol-label">إجمالي الحجم</div>
            <div class="vol-value">${compact(totalVolume)} <small>كجم</small></div>
            ${delta !== null ? `<div class="vol-delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '↗' : '↘'} ${Math.abs(delta)}% عن الفترة اللي فاتت</div>` : ''}
          </div>
          <div class="vol-side">
            <div><b>${shown.length}</b><span>تمرين</span></div>
            <div><b>${minutes}</b><span>دقيقة</span></div>
          </div>
        </div>
        <div class="chart-wrap">${barChart(weeks)}</div>
      </section>

      <section class="card fade-in">
        <div class="card-head">
          <div class="h2">السجل</div>
          <span class="chip">${all.length} تمرين</span>
        </div>
        <div class="hist-list">
          ${shown.length ? shown.map(sessionCard).join('') : `<p class="muted tiny">مفيش تمارين في الفترة دي.</p>`}
        </div>
      </section>
    </div>`;
  },

  action(act, el) {
    if (act === 'period') {
      store.update((s) => { s.ui.historyPeriod = el.dataset.v; });
      return true;
    }
    if (act === 'start') { startSession(); return true; }
    if (act === 'open-session') {
      const date = el.dataset.date;
      store.update((s) => { s.ui.openSession = s.ui.openSession === date ? null : date; });
      return true;
    }
    if (act === 'repeat-session') {
      const rec = store.state.sessions[el.dataset.date];
      startSession({ routineId: rec?.routineId || 'home', dayIndex: rec?.dayIndex });
      return true;
    }
    return false;
  }
};

function sessionCard(s) {
  const st = sessionStats(s);
  const rec = store.state.sessions[s.date];
  const prs = rec?.prs || [];
  const d = fromKey(s.date);
  const open = store.state.ui.openSession === s.date;
  const sets = store.state.logs.filter((l) => l.date === s.date);
  const byEx = [];
  for (const log of sets) {
    let group = byEx.find((g) => g.exId === log.exId);
    if (!group) { group = { exId: log.exId, name: log.exName, muscle: log.muscle, sets: [] }; byEx.push(group); }
    group.sets.push(log);
  }
  const detail = open ? `<div class="hist__detail">
      ${byEx.map((g) => `<div class="hist__ex">
        <div class="hist__exname">${esc(g.name || '')}<span>${esc(muscleLabel(g.muscle))}</span></div>
        <div class="hist__exsets">${g.sets.map((x) => `<span class="set-pill">${Number(x.weight) ? fmtWeight(x.weight) + '×' : 'BW×'}${x.reps}</span>`).join('')}</div>
      </div>`).join('')}
      <button class="btn btn--ghost btn--block" data-act="repeat-session" data-date="${esc(s.date)}">كرر التمرين ده</button>
    </div>` : '';

  return `<div class="hist${open ? ' hist--open' : ''}">
    <div class="hist__head">
      <div>
        <div class="hist__name">${esc(rec?.dayName || s.dayName || 'تمرين')} ${prs.length ? '<span class="pr-badge">PR</span>' : ''}</div>
        <div class="hist__date">${esc(longDate(d))}</div>
      </div>
      <span class="hist__sets">${st.sets} سِت</span>
    </div>
    <div class="hist__tiles">
      <div><b>${compact(st.volume)}</b><span>حجم</span></div>
      <div><b>${rec?.minutes || 0}</b><span>دقيقة</span></div>
      <div><b>${st.sets}</b><span>سِت</span></div>
    </div>
    <button class="hist__toggle" data-act="open-session" data-date="${esc(s.date)}">
      ${open ? 'اقفل' : 'شوف التفاصيل'}
    </button>
    ${detail}
  </div>`;
}

function topbar(state) {
  return `<header class="topbar">
    <div class="brand">
      <div class="brand__mark">${icon('dumbbell')}</div>
      <div><div class="brand__name">تمريني</div><div class="brand__sub">سجل التمرين</div></div>
    </div>
    <button class="chip" data-act="tab" data-tab="routines">برنامجي</button>
  </header>`;
}

/* ============================================================
   SUMMARY — Logr's "Lift complete"
   ============================================================ */
export const summaryView = {
  name: 'summary',

  render() {
    const state = store.state;
    const dates = Object.keys(state.sessions).sort();
    const date = dates[dates.length - 1];
    const rec = date ? state.sessions[date] : null;
    if (!rec) return `<div class="view">${topbar(state)}${emptyState()}</div>`;

    const logs = state.logs.filter((l) => l.date === date);
    const byEx = new Map();
    for (const l of logs) {
      const cur = byEx.get(l.exId) || { name: l.exName, sets: 0, top: 0, topReps: 0, pr: false };
      cur.sets += 1;
      cur.pr = cur.pr || !!l.pr;
      if (Number(l.weight) > cur.top) { cur.top = Number(l.weight); cur.topReps = Number(l.reps); }
      byEx.set(l.exId, cur);
    }
    const prs = [...byEx.entries()].filter(([, v]) => v.pr);

    return `<div class="view">
      <header class="summary-head">
        <div class="summary-title">${icon('check')} التمرين خلص</div>
        <div class="summary-sub">${esc(rec.dayName || 'تمرين')} · ${esc(longDate(fromKey(date)))}</div>
      </header>

      <div class="summary-stats">
        <div class="stat-tile"><b>${rec.minutes}</b><span>دقيقة</span></div>
        <div class="stat-tile"><b>${compact(rec.volume || 0)}</b><span>حجم (كجم)</span></div>
        <div class="stat-tile"><b>${rec.sets}</b><span>سِت</span></div>
        <div class="stat-tile"><b>${rec.exercises}</b><span>تمرين</span></div>
      </div>

      ${prs.length ? `<section class="card card--accent pr-card">
        <div class="pr-card__title">${icon('bolt')} أرقام قياسية جديدة</div>
        ${prs.map(([, v]) => `<div class="pr-row"><b>${esc(v.name)}</b><span class="num" dir="ltr">${v.topReps} × ${fmtWeight(v.top)} كجم</span></div>`).join('')}
      </section>` : ''}

      <section class="card">
        <div class="card-head"><div class="h2">ملخص التمارين</div><span class="chip">${byEx.size}</span></div>
        <div class="sum-list">
          ${[...byEx.values()].map((v) => `<div class="sum-row">
            <span class="sum-name">${esc(v.name)} ${v.pr ? '<span class="pr-badge">PR</span>' : ''}</span>
            <span class="sum-top num" dir="ltr">${v.top ? `${v.topReps} × ${fmtWeight(v.top)}` : 'BW'}</span>
            <span class="sum-sets">${v.sets} سِت</span>
          </div>`).join('')}
        </div>
      </section>

      <section class="card">
        <div class="h2">التمرين كان عامل إيه؟</div>
        <input class="note-input" type="text" placeholder="ملاحظة على التمرين (اختياري)" value="${esc(rec.note || '')}" data-act="session-note" data-date="${esc(date)}">
      </section>

      <button class="btn btn--finish btn--block btn--lg" data-act="done">احفظ واقفل</button>
    </div>`;
  },

  action(act, el) {
    if (act === 'done') { location.hash = '#/today'; return true; }
    if (act === 'start') { startSession(); return true; }
    return false;
  },

  input(el) {
    if (el.dataset.act !== 'session-note') return;
    const date = el.dataset.date;
    store.update((s) => { if (s.sessions[date]) s.sessions[date].note = el.value; });
  }
};

/* ============================================================
   ROUTINES — templates
   ============================================================ */
export const routinesView = {
  name: 'routines',

  render() {
    const state = store.state;
    const active = state.routines.active || 'home';
    const tm = state.routines.tm || {};
    return `<div class="view">
      ${topbar(state)}
      <section class="hero">
        <div class="hero__greet">برنامجي</div>
        <h1 class="hero__title">اختار الخطة اللي بتتمرن بيها</h1>
        <p class="hero__lead">التمارين كلها بتتسجل بنفس الطريقة، والتبديل مش بيمسح أي حاجة.</p>
      </section>

      <div class="routines">
        ${Object.values(ROUTINES).map((r) => `<section class="card routine${r.id === active ? ' routine--on' : ''}">
          <div class="card-head">
            <div>
              <div class="h2">${esc(r.name)}</div>
              <div class="sub">${esc(r.desc || '')}</div>
            </div>
            <span class="chip${r.id === active ? ' chip--accent' : ''}">${esc(r.tag || '')}</span>
          </div>
          <div class="routine__foot">
            <span class="tiny faint">${r.days?.length ? r.days.map((d) => d.name || d.id).join(' · ') : 'السبت · الاتنين · الأربع'}</span>
            <button class="btn ${r.id === active ? 'btn--ghost' : 'btn--primary'} btn--sm" data-act="use" data-v="${r.id}">
              ${r.id === active ? 'ابدأ النهاردة' : 'اختار'}
            </button>
          </div>
          ${r.id === 'f531' && r.id === active ? `<div class="tm-grid">
            ${Object.keys(TM_LABELS).map((k) => `<label class="tm-field">
              <span>${esc(TM_LABELS[k])}</span>
              <input type="number" inputmode="decimal" step="2.5" min="0" value="${esc(tm[k] ?? 0)}" data-act="tm" data-k="${k}">
            </label>`).join('')}
          </div>
          <p class="tiny faint" style="margin-top:var(--space-2)">أقصى وزن ليك في كل حركة. الأوزان بتتحسب منه كل أسبوع.</p>` : ''}
        </section>`).join('')}
      </div>
    </div>`;
  },

  action(act, el) {
    if (act === 'use') {
      const id = el.dataset.v;
      store.update((s) => { s.routines.active = id; });
      startSession({ routineId: id });
      return true;
    }
    return false;
  },

  input(el) {
    if (el.dataset.act !== 'tm') return;
    const k = el.dataset.k;
    const v = Number(el.value) || 0;
    store.update((s) => { s.routines.tm = { ...s.routines.tm, [k]: v }; });
  }
};
