/* ============================================================
   programme.js · the eight-week programme, as data
   ------------------------------------------------------------
   Views never contain exercise text or numbers. Everything the
   player shows comes from here, so progression is one rule in
   one place instead of a number copied into the markup.
   ============================================================ */

export const TOTAL_WEEKS = 8;
export const SESSIONS_PER_WEEK = 3;

/** Egyptian week: Saturday, Monday, Wednesday. */
export const SCHEDULE = { 6: 'A', 1: 'B', 3: 'C' };
export const SCHEDULE_LABEL = 'السبت · الاتنين · الأربع';

/**
 * Sets, reps, rest and how-to for every movement.
 *  base/step  → reps in week 1, and how much they climb each week
 *  main       → gets a fourth set from week 5
 *  rest       → seconds between sets in week 1; it shrinks 5s a week
 */
export const SESSIONS = {
  A: {
    key: 'A',
    name: 'قوة الجسم كله',
    short: 'قوة',
    icon: 'dumbbell',
    minutes: 30,
    desc: 'دمبلز: رجل، صدر، ضهر، كتف، بطن',
    exercises: [
      { id: 'a-warm', name: 'تسخين: مشي في المكان', kind: 'warmup', sets: 1, base: 3, step: 0, unit: 'دقيقة', rest: 20,
        how: 'امشي في مكانك وحرّك دراعاتك شوية لحد ما جسمك يسخن.' },
      { id: 'a-squat', name: 'سكوات بالدمبل', kind: 'work', main: true, sets: 3, base: 10, step: 2, unit: 'عدة', rest: 60,
        how: 'الدمبلز جنبك، انزل لتحت كأنك بتقعد على كرسي، وبعدين اقف. ضهرك يفضل مفرود والصدر لفوق.' },
      { id: 'a-bench', name: 'بنش برس على الأرض', kind: 'work', main: true, sets: 3, base: 10, step: 2, unit: 'عدة', rest: 60,
        how: 'اتمدد على ضهرك على السجادة، الدمبلز في إيديك، اطلع لفوق وارجع بهدوء. الكوع ما ينزلش تحت مستوى جسمك.' },
      { id: 'a-row', name: 'سحب بالدمبل', kind: 'work', main: true, sets: 3, base: 10, step: 2, unit: 'عدة', rest: 60,
        how: 'اتني برجلك شوية وضهرك مفرود، اسحب الدمبلز ناحية بطنك وارجع. اضغط ضهرك في الآخر.' },
      { id: 'a-lunge', name: 'لانجز (خطوة قدام)', kind: 'work', sets: 3, base: 8, step: 1, unit: 'عدة لكل رجل', rest: 55,
        how: 'خطوة كبيرة قدام، انزل بركبتك الورانية لفوق شوية، وارجع. بدّل الرجل.' },
      { id: 'a-raise', name: 'رفع أكتاف جانبي', kind: 'work', sets: 3, base: 12, step: 2, unit: 'عدة', rest: 45,
        how: 'الدمبلز جنبك، ارفعهم على الجنب لحد ما يبقوا في مستوى كتفك. متحركش جسمك.' },
      { id: 'a-plank', name: 'بلانك', kind: 'work', sets: 3, base: 30, step: 5, unit: 'ثانية', rest: 45,
        how: 'اتسند على كوعك وسنان رجلك، جسمك خط مستقيم، وشد بطنك. النفس يفضل عادي.' }
    ]
  },
  B: {
    key: 'B',
    name: 'كارديو وحرق',
    short: 'كارديو',
    icon: 'pulse',
    minutes: 30,
    desc: 'مشاية + وزن الجسم، لصحة القلب والحرق',
    exercises: [
      { id: 'b-warm', name: 'تسخين: مشي سريع على المشاية', kind: 'warmup', sets: 1, base: 5, step: 0, unit: 'دقيقة', rest: 20,
        how: 'امشي 5 دقايق على سرعة هادية، وارفع إيدك شوية.' },
      { id: 'b-run', name: 'جري متقطع', kind: 'cardio', sets: 5, base: 1, step: 0, unit: 'دقيقة جري', rest: 60,
        how: 'دقيقة جري سريع، وبعدها دقيقتين مشي. كررها 5 مرات.',
        cue: (w) => `سرعة الجري ${(8 + 0.3 * (w - 1)).toFixed(1)} كم/س، والمشي ${(5 + 0.2 * (w - 1)).toFixed(1)} كم/س` },
      { id: 'b-squat', name: 'سكوات بوزن الجسم', kind: 'work', sets: 3, base: 15, step: 3, unit: 'عدة', rest: 45,
        how: 'من غير دمبلز، انزل واقف بنفس الطريقة، والركبة في اتجاه صوابع رجلك.' },
      { id: 'b-push', name: 'بوش أب', kind: 'work', sets: 3, base: 8, step: 2, unit: 'عدة', rest: 60,
        how: 'لو صعب عليك، ارتكب على ركبك. جسمك يبقى مستقيم ومتطلعش وسطك.' },
      { id: 'b-bridge', name: 'جسر المؤخرة', kind: 'work', sets: 3, base: 15, step: 3, unit: 'عدة', rest: 45,
        how: 'اتمدد على ضهرك، رجلك على الأرض، ارفع وسطك لفوق واقفل المؤخرة ثانية وارجع.' },
      { id: 'b-cool', name: 'تبريد: مشي هادي', kind: 'cooldown', sets: 1, base: 3, step: 0, unit: 'دقيقة', rest: 0,
        how: '3 دقايق مشي بطيء والنفس يرجع طبيعي.' }
    ]
  },
  C: {
    key: 'C',
    name: 'قوة + بطن',
    short: 'قوة وبطن',
    icon: 'flame',
    minutes: 30,
    desc: 'دمبلز: ضهر، كتف، وسط، وبطن',
    exercises: [
      { id: 'c-warm', name: 'تسخين: مشي في المكان', kind: 'warmup', sets: 1, base: 3, step: 0, unit: 'دقيقة', rest: 20,
        how: '3 دقايق مشي ولف دراعاتك.' },
      { id: 'c-rdl', name: 'رومانيان ديدليفت', kind: 'work', main: true, sets: 3, base: 10, step: 2, unit: 'عدة', rest: 60,
        how: 'الدمبلز قدام فخدك، انزل بضهر مفرود لحد نص الساق، واطلع بشد الضهر والمؤخرة.' },
      { id: 'c-press', name: 'ضغط كتف بالدمبل', kind: 'work', main: true, sets: 3, base: 10, step: 2, unit: 'عدة', rest: 60,
        how: 'الدمبلز في مستوى ودنك، ارفعهم لفوق وارجع بهدوء. متقوسش ضهرك.' },
      { id: 'c-goblet', name: 'سكوات جوبلت', kind: 'work', sets: 3, base: 12, step: 2, unit: 'عدة', rest: 60,
        how: 'شيل دمبل واحد قدام صدرك واعمل سكوات. الكوع جوه بين الرجلين.' },
      { id: 'c-crunch', name: 'بطن (كرنش)', kind: 'work', sets: 3, base: 15, step: 3, unit: 'عدة', rest: 45,
        how: 'اتمدد على ضهرك، ارفع كتفك عن الأرض وشد بطنك، وارجع بهدوء.' },
      { id: 'c-side', name: 'بلانك جانبي', kind: 'work', sets: 3, base: 20, step: 5, unit: 'ثانية لكل ناحية', rest: 45,
        how: 'اتسند على كوعك على الجنب، وارفع وسطك. بدّل الناحية.' }
    ]
  }
};

/* ---- progression -------------------------------------------- */

export function weekOf(date, startKey) {
  const start = new Date(`${startKey}T00:00:00`);
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((day - start) / 86400000 / 7) + 1;
}

export function currentWeek(startKey, now = new Date()) {
  return Math.min(TOTAL_WEEKS, Math.max(1, weekOf(now, startKey)));
}

/** Sets, reps and the label the player shows for a given week. */
export function targetFor(ex, week) {
  const sets = ex.sets + (week >= 5 && ex.main ? 1 : 0);
  const reps = ex.base + ex.step * (week - 1);
  if (ex.kind === 'warmup' || ex.kind === 'cooldown') {
    return { sets: 1, reps, unit: ex.unit, label: `${reps} ${ex.unit}` };
  }
  if (ex.kind === 'cardio') {
    return { sets, reps, unit: ex.unit, label: `${sets} × ${reps} ${ex.unit}` };
  }
  return { sets, reps, unit: ex.unit, label: `${sets} × ${reps} ${ex.unit}` };
}

/** Rest shrinks five seconds a week, never below 20s. */
export function restFor(ex, week) {
  if (!ex.rest) return 0;
  return Math.max(20, ex.rest - (week - 1) * 5);
}

export function cueFor(ex, week) {
  return typeof ex.cue === 'function' ? ex.cue(week) : '';
}

export function weekFocus(week) {
  if (week <= 2) return 'تأسيس: اتعوّد على الحركة والوزن';
  if (week <= 4) return 'زيادة تدريجية في العدد';
  if (week === 5) return 'من هنا: سِت زيادة + راحة أقصر';
  if (week <= 7) return 'شدة أعلى، نفس الراحة القصيرة';
  return 'أسبوع التثبيت والقياس';
}

export function sessionFor(date = new Date()) {
  return SCHEDULE[date.getDay()] || null;
}

export function nextTraining(from = new Date()) {
  for (let i = 1; i <= 7; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    const key = SCHEDULE[d.getDay()];
    if (key) return { date: d, key, session: SESSIONS[key] };
  }
  return { date: new Date(from.getTime() + 86400000), key: 'A', session: SESSIONS.A };
}

export function totalSets(session, week) {
  return session.exercises.reduce((n, ex) => n + targetFor(ex, week).sets, 0);
}
