/* ============================================================
   camera.js · form check with the phone propped up
   ------------------------------------------------------------
   Opens the camera, watches the body move, counts reps from the
   movement, records the set, and logs what he confirms. The
   counting is motion based: it sees the body travel down and up,
   it does not track joints, so the number is always confirmed by
   him before it is saved.
   ============================================================ */

import { store } from './store.js?v=5';
import { activeExercise, logFromCamera } from './session.js?v=5';
import { $, esc, toast, beep, haptic } from './ui.js?v=5';
import { createCounter } from './motion.js?v=5';

const W = 48;
const H = 64;

let stream = null;
let raf = 0;
let canvas = null;
let ctx = null;
let bg = null;
let warmup = 0;
let recorder = null;
let chunks = [];
let videoUrl = null;
let counting = false;
let confirmOpen = false;
let lastCount = 0;

const counter = createCounter();

function resetCounter() {
  counter.reset();
  bg = null;
  warmup = 0;
}

function stopEverything() {
  cancelAnimationFrame(raf);
  raf = 0;
  counting = false;
  if (recorder && recorder.state === 'recording') {
    try { recorder.stop(); } catch { /* already stopped */ }
  }
  recorder = null;
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
}

let energy = 0;

/** One animation frame: paint the video small, compare it to a slowly learned background. */
function frame() {
  if (!counting) return;
  const video = $('#form-video-live');
  if (ctx && video && video.readyState >= 2) {
    try { ctx.drawImage(video, 0, 0, W, H); } catch { /* frame not ready */ }
  }
  const data = ctx.getImageData(0, 0, W, H).data;
  const cur = new Float32Array(W * H);
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    cur[p] = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  }
  if (!bg) { bg = Float32Array.from(cur); warmup = 0; }

  let sum = 0;
  let weighted = 0;
  for (let p = 0; p < cur.length; p += 1) {
    const fg = Math.abs(cur[p] - bg[p]);
    if (fg > 25) {
      sum += fg;
      weighted += Math.floor(p / W) * fg;
    }
    bg[p] = bg[p] * 0.94 + cur[p] * 0.06;
  }
  energy = sum / (W * H) / 255;

  // let the background settle for a moment so the first frame is not counted as movement
  if (warmup < 20) warmup += 1;
  else if (sum > 400) step(weighted / sum);

  paint();
  raf = requestAnimationFrame(frame);
}

/** One swing of the body = one rep, once it comes back to where it started. */
function step(y) {
  if (counter.step(y, performance.now())) {
    beep(880, 40);
    haptic(8);
  }
}

function paint() {
  const node = $('#form-count');
  if (node) node.textContent = String(counter.count);
  const bar = $('#form-energy');
  if (bar) bar.style.width = `${Math.min(100, Math.round(energy * 700))}%`;
  const hint = $('#form-hint');
  if (hint) hint.dataset.show = energy > 0.004 ? 'true' : 'false';
}

async function startCamera(video) {
  const media = navigator.mediaDevices;
  if (!media || !media.getUserMedia) {
    return 'المتصفح ده مش بيدعم الكاميرا. افتح التطبيق من اللينك على تليفونك.';
  }
  try {
    stream = await media.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } }, audio: false });
  } catch (err) {
    if (err && err.name === 'NotAllowedError') return 'محتاج تسمح للكاميرا من إعدادات المتصفح، وبعدين افتح الشاشة دي تاني.';
    if (err && err.name === 'NotFoundError') return 'مش لاقي كاميرا على الجهاز ده.';
    return 'الكاميرا مش راضية تفتح. اقفل التطبيق وافتحه تاني.';
  }
  video.srcObject = stream;
  try { await video.play(); } catch { /* autoplay may need the tap that opened this screen */ }
  return null;
}

function startRecording() {
  chunks = [];
  videoUrl = null;
  if (typeof MediaRecorder === 'undefined' || !stream) return;
  const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  try {
    recorder = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: recorder?.mimeType || 'video/webm' });
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      videoUrl = URL.createObjectURL(blob);
      const box = $('#form-video');
      if (box) {
        box.innerHTML = `<video src="${videoUrl}" controls playsinline class="form__playback"></video>
          <a class="btn btn--ghost btn--block" href="${videoUrl}" download="tamrini-set-${Date.now()}.mp4">حمّل الفيديو</a>`;
        box.dataset.show = 'true';
      }
    };
    recorder.start();
  } catch { recorder = null; }
}

export const formView = {
  name: 'form',

  render(param) {
    const exId = param || '';
    const ex = activeExercise(exId);
    if (!ex) {
      return `<div class="view"><div class="card"><div class="h2">مفيش تمرين مفتوح</div>
        <p class="muted tiny" style="margin-top:var(--space-3)">ابدأ تمرين الأول، وبعدين صوّر السِت.</p>
        <button class="btn btn--primary btn--block" style="margin-top:var(--space-4)" data-act="close-form">ارجع للتمرين</button></div></div>`;
    }
    const target = ex.reps || 10;
    const unit = ex.unit === 'ثانية' ? 'ثانية' : 'عدة';
    return `<div class="view form">
      <header class="form__head">
        <button class="icon-btn" data-act="close-form" aria-label="رجوع">→</button>
        <div>
          <div class="h2">${esc(ex.name)}</div>
          <div class="tiny faint">الهدف ${target} ${unit}${ex.sets ? ` · ${ex.sets} سِت` : ''}</div>
        </div>
      </header>

      <div class="form__stage">
        <video id="form-video-live" class="form__video" playsinline muted autoplay></video>
        <div class="form__overlay">
          <div class="form__count num" id="form-count">0</div>
          <div class="form__target">من ${target}</div>
        </div>
        <div class="form__bar"><i id="form-energy" style="width:0%"></i></div>
        <div class="form__hint" id="form-hint" data-show="false">تمام، شايفك</div>
      </div>

      <p class="form__note">ثبّت التليفون على حاجة قدامك وخلي جسمك كله في الكادر. العدّاد بيمشي على حركتك لفوق ولتحت، فالرقم تقديري وانت اللي تأكده قبل ما يتسجل.</p>

      <div class="form__actions">
        <button class="btn btn--primary btn--block" data-act="form-start" id="form-start">${'ابدأ العد والتسجيل'}</button>
        <button class="btn btn--ghost btn--block" data-act="form-reset">صفّر العداد</button>
      </div>

      <div class="form__video-box" id="form-video" data-show="false"></div>

      <div class="form__error" id="form-error" data-show="false"></div>

      ${confirmOpen ? `<section class="card form__confirm">
        <div class="h2">السِت خلص؟</div>
        <p class="muted tiny" style="margin:var(--space-2) 0 var(--space-4)">العدّاد قال ${lastCount}. عدّل الرقم لو مش مظبوط وبعدين سجّله.</p>
        <div class="form__adjust">
          <button class="icon-btn" data-act="form-minus" aria-label="ناقص">−</button>
          <span class="num" id="form-final">${lastCount}</span>
          <button class="icon-btn" data-act="form-plus" aria-label="زايد">+</button>
        </div>
        <button class="btn btn--primary btn--block" style="margin-top:var(--space-4)" data-act="form-save">سجّل السِت</button>
        <button class="btn btn--ghost btn--block" style="margin-top:var(--space-2)" data-act="form-cancel">لسه مخلصتش</button>
      </section>` : ''}
    </div>`;
  },

  mount(param) {
    const video = $('#form-video-live');
    if (!video) return;
    if (!confirmOpen) resetCounter();
    startCamera(video).then((err) => {
      if (!err) return;
      const box = $('#form-error');
      if (box) { box.textContent = err; box.dataset.show = 'true'; }
      const start = $('#form-start');
      if (start) start.disabled = true;
    });
    canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext('2d', { willReadFrequently: true });
  },

  unmount() {
    stopEverything();
    resetCounter();
    confirmOpen = false;
  },

  action(act, el) {
    const param = location.hash.split('/')[1] || '';

    if (act === 'close-form') {
      stopEverything();
      location.hash = '#/session';
      return true;
    }

    if (act === 'form-start') {
      if (counting) return true;
      counting = true;
      resetCounter();
      startRecording();
      el.textContent = 'بيعدّ… دوس خلص لما تخلص';
      el.dataset.act = 'form-finish';
      raf = requestAnimationFrame(frame);
      return true;
    }

    if (act === 'form-finish') {
      counting = false;
      cancelAnimationFrame(raf);
      if (recorder && recorder.state === 'recording') { try { recorder.stop(); } catch { /* noop */ } }
      lastCount = counter.count;
      confirmOpen = true;
      const host = $('#view');
      if (host) host.innerHTML = formView.render(param);
      formView.mount(param);
      return true;
    }

    if (act === 'form-reset') {
      resetCounter();
      paint();
      return true;
    }

    if (act === 'form-plus' || act === 'form-minus') {
      lastCount = Math.max(0, lastCount + (act === 'form-plus' ? 1 : -1));
      const node = $('#form-final');
      if (node) node.textContent = String(lastCount);
      return true;
    }

    if (act === 'form-cancel') {
      confirmOpen = false;
      const host = $('#view');
      if (host) host.innerHTML = formView.render(param);
      formView.mount(param);
      return true;
    }

    if (act === 'form-save') {
      const reps = Math.max(1, lastCount);
      const ok = logFromCamera(param, reps);
      stopEverything();
      confirmOpen = false;
      if (ok) {
        toast(`تسجل ${reps} عدة`);
        location.hash = '#/session';
      } else {
        toast('مفيش سِت فاضية في التمرين ده');
      }
      return true;
    }

    return false;
  }
};
