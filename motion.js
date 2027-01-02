/* ============================================================
   motion.js · rep counter from body movement
   ------------------------------------------------------------
   The camera sees the body travel down and back up; each full
   swing is one rep. Pure maths, no DOM, so it can be tested on
   its own and swapped for joint tracking later.
   ============================================================ */

export function createCounter({ minSwing = 3.5, minFlipMs = 300 } = {}) {
  const s = { count: 0, dir: 0, ext: null, lastFlip: 0, flips: 0 };

  return {
    get count() { return s.count; },
    get flips() { return s.flips; },
    reset() { s.count = 0; s.dir = 0; s.ext = null; s.lastFlip = 0; s.flips = 0; },
    setCount(n) { s.count = Math.max(0, Math.round(n)); },

    /** Feed one smoothed position; returns true when a rep was counted. */
    step(y, now) {
      if (!Number.isFinite(y)) return false;
      if (s.ext === null) { s.ext = y; return false; }
      if (s.dir === 0) { s.dir = y > s.ext ? 1 : -1; s.ext = y; return false; }

      const sameWay = (s.dir === 1 && y > s.ext) || (s.dir === -1 && y < s.ext);
      if (sameWay) {
        if (Math.abs(y - s.ext) > 0.6) s.ext = y;
        return false;
      }

      if (Math.abs(y - s.ext) < minSwing) return false;
      if (now - s.lastFlip < minFlipMs) return false;

      s.lastFlip = now;
      s.flips += 1;
      s.dir = -s.dir;
      s.ext = y;

      if (s.flips % 2 === 0) {
        s.count += 1;
        return true;
      }
      return false;
    }
  };
}
