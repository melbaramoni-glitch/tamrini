/* ============================================================
   routines.js · training templates as data
   ------------------------------------------------------------
   home   → his original 8-week dumbbell/treadmill plan (Sat/Mon/Wed)
   ppl    → push / pull / legs rotation
   ul     → upper / lower rotation
   f531   → 5/3/1 with a training max per lift
   ============================================================ */

export const MUSCLES = {
  chest: 'صدر', back: 'ضهر', legs: 'رجل', shoulders: 'كتف',
  arms: 'دراع', core: 'بطن', cardio: 'كارديو'
};

const ex = (id, name, muscle, sets, reps, rest, extra = {}) => ({
  id, name, muscle, sets, reps, rest, unit: 'عدة', ...extra
});

const push = {
  id: 'push', name: 'Push — دفع', exercises: [
    ex('p-bench', 'بنش برس', 'chest', 4, 8, 90),
    ex('p-incline', 'بنش مايل بالدمبل', 'chest', 3, 10, 75),
    ex('p-shoulder', 'ضغط كتف', 'shoulders', 3, 10, 75),
    ex('p-lateral', 'رفع جانبي', 'shoulders', 3, 14, 45),
    ex('p-triceps', 'تراي بالكيبل', 'arms', 3, 12, 45)
  ]
};
const pull = {
  id: 'pull', name: 'Pull — سحب', exercises: [
    ex('u-row', 'سحب بار', 'back', 4, 8, 90),
    ex('u-pulldown', 'سحب علوي', 'back', 3, 10, 75),
    ex('u-cable-row', 'سحب أرضي', 'back', 3, 12, 60),
    ex('u-curl', 'بايسبس', 'arms', 3, 12, 45),
    ex('u-facepull', 'فيس بول', 'shoulders', 3, 15, 45)
  ]
};
const legs = {
  id: 'legs', name: 'Legs — رجل', exercises: [
    ex('l-squat', 'سكوات', 'legs', 4, 8, 120),
    ex('l-rdl', 'رومانيان ديدليفت', 'legs', 3, 10, 90),
    ex('l-press', 'ضغط الرجل', 'legs', 3, 12, 75),
    ex('l-curl', 'مرجحة الرجل الخلفي', 'legs', 3, 12, 45),
    ex('l-calf', 'رفع السمانة', 'legs', 3, 15, 40)
  ]
};

export const ROUTINES = {
  home: {
    id: 'home', name: 'تمرين البيت', tag: '3 أيام', rotation: false,
    desc: 'البرنامج الأصلي: دمبلز، مشاية، وزن الجسم',
    schedule: { 6: 0, 1: 1, 3: 2 },
    days: []           // filled from programme.js by views (kept out of here to avoid a cycle)
  },
  ppl: {
    id: 'ppl', name: 'Push · Pull · Legs', tag: '6 أيام', rotation: true,
    desc: 'دفع، سحب، رجل — أسبوعين كاملين',
    days: [push, pull, legs]
  },
  ul: {
    id: 'ul', name: 'Upper / Lower', tag: '4 أيام', rotation: true,
    desc: 'جسم علوي، جسم سفلي',
    days: [
      { id: 'upper', name: 'Upper — جسم علوي', exercises: [
        ex('p-bench', 'بنش برس', 'chest', 4, 8, 90),
        ex('u-row', 'سحب بار', 'back', 4, 8, 90),
        ex('p-shoulder', 'ضغط كتف', 'shoulders', 3, 10, 75),
        ex('u-pulldown', 'سحب علوي', 'back', 3, 10, 75),
        ex('u-curl', 'بايسبس', 'arms', 3, 12, 45),
        ex('p-triceps', 'تراي بالكيبل', 'arms', 3, 12, 45)
      ] },
      { id: 'lower', name: 'Lower — جسم سفلي', exercises: [
        ex('l-squat', 'سكوات', 'legs', 4, 8, 120),
        ex('l-rdl', 'رومانيان ديدليفت', 'legs', 3, 10, 90),
        ex('l-press', 'ضغط الرجل', 'legs', 3, 12, 75),
        ex('l-curl', 'مرجحة الرجل الخلفي', 'legs', 3, 12, 45),
        ex('l-calf', 'رفع السمانة', 'legs', 3, 15, 40),
        ex('core-plank', 'بلانك', 'core', 3, 45, 45, { unit: 'ثانية' })
      ] }
    ]
  },
  f531: {
    id: 'f531', name: '5/3/1', tag: '4 أيام', rotation: true, cycle: 4,
    desc: 'الأرقام من أقصى وزن ليك، والوزن بيتحسب لوحده',
    days: [
      { id: 'squat', name: 'يوم السكوات', exercises: [
        { id: 'l-squat', name: 'سكوات', muscle: 'legs', tm: 'squat', rest: 180, unit: 'عدة',
          weeks: [[[65, 5], [75, 5], [85, 5]], [[70, 5], [80, 5], [90, 5]], [[75, 3], [85, 3], [95, 1]], [[40, 5], [50, 5], [60, 5]]] },
        ex('l-rdl', 'رومانيان ديدليفت', 'legs', 3, 10, 90),
        ex('core-plank', 'بلانك', 'core', 3, 45, 45, { unit: 'ثانية' })
      ] },
      { id: 'bench', name: 'يوم البنش', exercises: [
        { id: 'p-bench', name: 'بنش برس', muscle: 'chest', tm: 'bench', rest: 180, unit: 'عدة',
          weeks: [[[65, 5], [75, 5], [85, 5]], [[70, 5], [80, 5], [90, 5]], [[75, 3], [85, 3], [95, 1]], [[40, 5], [50, 5], [60, 5]]] },
        ex('u-row', 'سحب بار', 'back', 4, 8, 90),
        ex('u-curl', 'بايسبس', 'arms', 3, 12, 45)
      ] },
      { id: 'dead', name: 'يوم الديدليفت', exercises: [
        { id: 'l-dead', name: 'ديدليفت', muscle: 'legs', tm: 'dead', rest: 180, unit: 'عدة',
          weeks: [[[65, 5], [75, 5], [85, 5]], [[70, 5], [80, 5], [90, 5]], [[75, 3], [85, 3], [95, 1]], [[40, 5], [50, 5], [60, 5]]] },
        ex('u-pulldown', 'سحب علوي', 'back', 3, 10, 75),
        ex('core-plank', 'بلانك', 'core', 3, 45, 45, { unit: 'ثانية' })
      ] },
      { id: 'press', name: 'يوم الضغط', exercises: [
        { id: 'p-shoulder', name: 'ضغط كتف', muscle: 'shoulders', tm: 'press', rest: 150, unit: 'عدة',
          weeks: [[[65, 5], [75, 5], [85, 5]], [[70, 5], [80, 5], [90, 5]], [[75, 3], [85, 3], [95, 1]], [[40, 5], [50, 5], [60, 5]]] },
        ex('u-pulldown', 'سحب علوي', 'back', 3, 10, 75),
        ex('p-triceps', 'تراي بالكيبل', 'arms', 3, 12, 45)
      ] }
    ]
  }
};

export const TM_LABELS = { squat: 'السكوات', bench: 'البنش', dead: 'الديدليفت', press: 'الضغط' };

export function routineOf(id) {
  return ROUTINES[id] || ROUTINES.home;
}

/** Which day of the routine is "today". */
export function dayIndexFor(routine, state) {
  const days = routine.days.length;
  if (!days) return 0;
  if (routine.schedule) {
    const idx = routine.schedule[new Date().getDay()];
    return typeof idx === 'number' ? Math.min(idx, days - 1) : 0;
  }
  // rotation: continue from the last finished day of this routine
  const last = state.lastDay && state.lastDay[routine.id];
  return typeof last === 'number' ? (last + 1) % days : 0;
}

/** 5/3/1 percentages, or a plain set/rep prescription. */
export function prescription(exercise, ctx) {
  const { week = 1, tm = {} } = ctx || {};
  if (exercise.weeks) {
    const cycle = ((Math.max(1, week) - 1) % 4);
    const scheme = exercise.weeks[cycle] || exercise.weeks[0];
    const max = Number(tm[exercise.tm] || 0);
    const sets = scheme.map(([pct, reps]) => ({
      reps,
      pct,
      weight: max ? Math.round((max * pct) / 100 / 2.5) * 2.5 : 0
    }));
    return {
      sets: sets.length,
      reps: sets[0].reps,
      repsList: sets.map((s) => s.reps),
      weightHint: sets[0].weight,
      label: sets.map((s) => `${s.weight || s.pct + '%'}×${s.reps}`).join(' · ')
    };
  }
  return {
    sets: exercise.sets || 3,
    reps: exercise.reps || 10,
    repsList: null,
    weightHint: 0,
    label: `${exercise.sets || 3} × ${exercise.reps || 10} ${exercise.unit || 'عدة'}`
  };
}
