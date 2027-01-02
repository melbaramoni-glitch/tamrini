/* ============================================================
   library.js · the exercise library
   ------------------------------------------------------------
   Every exercise he can add to a session or to a routine day.
   The plan's own eight live in programme.js; these are the extra
   ones, with a muscle, the kit needed and a default prescription.
   ============================================================ */

import { MUSCLES } from './routines.js?v=5';

const e = (id, name, muscle, equipment, sets, reps, rest, unit = 'عدة') => ({
  id, name, muscle, equipment, sets, reps, rest, unit
});

export const LIBRARY = [
  /* ---- chest ---- */
  e('lib-bench-bar', 'بنش برس بالبار', 'chest', 'بار', 4, 8, 90),
  e('lib-bench-db', 'بنش بالدمبل', 'chest', 'دمبل', 4, 10, 90),
  e('lib-incline-db', 'بنش مايل بالدمبل', 'chest', 'دمبل', 3, 10, 75),
  e('lib-incline-bar', 'بنش مايل بالبار', 'chest', 'بار', 3, 8, 90),
  e('lib-fly-db', 'تفتيح بالدمبل', 'chest', 'دمبل', 3, 12, 60),
  e('lib-cable-cross', 'كروس أوفر', 'chest', 'كيبل', 3, 15, 45),
  e('lib-floor-press', 'بنش برس على الأرض', 'chest', 'دمبل', 3, 10, 60),
  e('lib-pushup', 'ضغط بوش أب', 'chest', 'وزن الجسم', 3, 12, 45),
  e('lib-dips', 'ديبس', 'chest', 'وزن الجسم', 3, 10, 60),

  /* ---- back ---- */
  e('lib-deadlift', 'ديدليفت', 'back', 'بار', 4, 5, 180),
  e('lib-row-bar', 'سحب بار (بنت)', 'back', 'بار', 4, 8, 90),
  e('lib-pulldown', 'سحب علوي', 'back', 'كيبل', 3, 10, 75),
  e('lib-row-cable', 'سحب أرضي', 'back', 'كيبل', 3, 12, 60),
  e('lib-row-db', 'سحب دمبل بدراع واحدة', 'back', 'دمبل', 3, 10, 60),
  e('lib-tbar', 'تي بار', 'back', 'بار', 3, 10, 75),
  e('lib-facepull', 'فيس بول', 'back', 'كيبل', 3, 15, 45),
  e('lib-hyper', 'هايبر إكستنشن', 'back', 'وزن الجسم', 3, 15, 45),
  e('lib-pullup', 'عقلة', 'back', 'وزن الجسم', 3, 8, 90),

  /* ---- legs ---- */
  e('lib-squat-bar', 'سكوات بالبار', 'legs', 'بار', 4, 8, 120),
  e('lib-squat-db', 'سكوات بالدمبل', 'legs', 'دمبل', 4, 10, 90),
  e('lib-goblet', 'سكوات جوبليت', 'legs', 'دمبل', 3, 12, 75),
  e('lib-rdl', 'رومانيان ديدليفت', 'legs', 'بار', 3, 10, 90),
  e('lib-legpress', 'ضغط الرجل', 'legs', 'جهاز', 3, 12, 75),
  e('lib-legext', 'مرجحة الرجل الأمامي', 'legs', 'جهاز', 3, 12, 60),
  e('lib-legcurl', 'مرجحة الرجل الخلفي', 'legs', 'جهاز', 3, 12, 60),
  e('lib-calf', 'رفع السمانة واقف', 'legs', 'دمبل', 4, 15, 40),
  e('lib-lunge', 'لانجز', 'legs', 'دمبل', 3, 10, 75),
  e('lib-hipthrust', 'هيب ثراست', 'legs', 'بار', 3, 10, 90),

  /* ---- shoulders ---- */
  e('lib-press-bar', 'ضغط كتف بالبار', 'shoulders', 'بار', 4, 8, 90),
  e('lib-press-db', 'ضغط كتف بالدمبل', 'shoulders', 'دمبل', 3, 10, 75),
  e('lib-lateral', 'رفع جانبي', 'shoulders', 'دمبل', 3, 14, 45),
  e('lib-front-raise', 'رفع أمامي', 'shoulders', 'دمبل', 3, 12, 45),
  e('lib-rear-fly', 'رفع خلفي', 'shoulders', 'دمبل', 3, 15, 45),
  e('lib-shrug', 'شراغز', 'shoulders', 'دمبل', 3, 15, 45),

  /* ---- arms ---- */
  e('lib-curl-bar', 'بايسبس بالبار', 'arms', 'بار', 3, 10, 60),
  e('lib-curl-db', 'بايسبس بالدمبل', 'arms', 'دمبل', 3, 12, 45),
  e('lib-hammer', 'هامر كيرل', 'arms', 'دمبل', 3, 12, 45),
  e('lib-triceps-cable', 'تراي بالكيبل', 'arms', 'كيبل', 3, 12, 45),
  e('lib-triceps-french', 'تراي فرنسي', 'arms', 'دمبل', 3, 12, 45),
  e('lib-triceps-bench', 'تراي ديبس على البنش', 'arms', 'وزن الجسم', 3, 12, 45),

  /* ---- core ---- */
  e('lib-plank', 'بلانك', 'core', 'وزن الجسم', 3, 45, 45, 'ثانية'),
  e('lib-side-plank', 'سايد بلانك', 'core', 'وزن الجسم', 3, 30, 45, 'ثانية'),
  e('lib-crunch', 'كرانش', 'core', 'وزن الجسم', 3, 15, 45),
  e('lib-legraise', 'رفع رجلين معلق', 'core', 'وزن الجسم', 3, 12, 45),
  e('lib-russian', 'روسيان تويست', 'core', 'دمبل', 3, 20, 45),
  e('lib-deadbug', 'ديد بج', 'core', 'وزن الجسم', 3, 12, 45),

  /* ---- cardio ---- */
  e('lib-treadmill', 'مشاية', 'cardio', 'جهاز', 1, 20, 0, 'دقيقة'),
  e('lib-bike', 'دراجة', 'cardio', 'جهاز', 1, 20, 0, 'دقيقة'),
  e('lib-rope', 'حبل', 'cardio', 'وزن الجسم', 3, 3, 60, 'دقيقة'),
  e('lib-rower', 'روينج', 'cardio', 'جهاز', 1, 15, 0, 'دقيقة')
];

const BY_ID = new Map(LIBRARY.map((x) => [x.id, x]));

export function exerciseById(id) {
  return BY_ID.get(id) || null;
}

export const MUSCLE_ORDER = ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'cardio'];

export function muscleName(key) {
  return MUSCLES[key] || key;
}

/** Filter the library by muscle and a free-text search on the Arabic name. */
export function searchLibrary(query, muscle) {
  const q = (query || '').trim();
  return LIBRARY.filter((x) => {
    if (muscle && x.muscle !== muscle) return false;
    if (!q) return true;
    return x.name.includes(q) || muscleName(x.muscle).includes(q) || x.equipment.includes(q);
  });
}
