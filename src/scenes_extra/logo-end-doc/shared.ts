/* Shared by the Design (Scene.tsx) and Render (canvas.ts) versions: frame and wordmark, then the end lockup — a pure
   function of t. */
import { ph } from '../../scenes/_kit/anim';

export const W = 1080, H = 1920;

/** fixed pictures (public/momo/logo/) */
export const LOGO_ASSET = {
  wordmarkDark: '/momo/logo/wordmark_dark.png',   // "momo" in #95005F, 274×252 (the post2 0 s wordmark, recoloured)
};
export const WORDMARK = { w: 274, h: 252 };

/* MoMo end lockup — "Post 2.mp4" 27 – 30 s (scene t = source t − 27, read at 24 fps):
     0.21 – 0.875 s  the shot fades linearly to flat #FBC5DC (mean of the lower frame: 0.18 at 0.33 s, 0.54 at 0.58 s)
     0.25 – 0.85     dark "momo" + partner badge fade in, ease-out (≈ 0.2 / 0.4 / 0.6 / 0.75 at frames 655 / 656 / 658 /
                     660), motion-blurred (double image) until ~0.44 s
     whole time      the lockup zooms out slowly about the frame centre (540, 960): −6.5 %/s (badge 616 → 538 px wide
                     from 0.875 to 2.83 s; logo and badge centres both converge on (539, 962))
   Layout at scale 1 (0.875 s): logo 188 px wide at x 115, badge 180 px tall at (359, 706), 56 px apart, centred on
   x 549.5, middle at y 796. */

export const END_DURATION = 3;
export const END_DEF = { color: '#FBC5DC' };   // the source's pink = the Hồng set's `wave`
export const ZOOM_C = { x: 540, y: 960 };

export function endAt(t: number) {
  return {
    overlay: ph(t, .21, .665),
    alpha: 1 - (1 - ph(t, .25, .6)) ** 2.5,
    blur: 10 * (1 - ph(t, .25, .19)),
    s: 1 - .065 * (t - .875),
  };
}

const LOCK = { logoW: 188, gap: 56, badgeH: 180, badgeMaxW: 700, cx: 549.5, cy: 796 };
/** logo + badge boxes at scale 1; the badge keeps its picture's aspect (180 px tall, ≤ 700 px wide) */
export function lockup(badge: { w: number; h: number } | null) {
  const lw = LOCK.logoW, lh = lw * WORDMARK.h / WORDMARK.w;
  let bw = 0, bh = 0;
  if (badge) { bh = LOCK.badgeH; bw = bh * badge.w / badge.h; if (bw > LOCK.badgeMaxW) { bw = LOCK.badgeMaxW; bh = bw * badge.h / badge.w; } }
  const total = lw + (badge ? LOCK.gap + bw : 0), x0 = LOCK.cx - total / 2;
  return {
    logo: { x: x0, y: LOCK.cy - lh / 2, w: lw, h: lh },
    badge: badge ? { x: x0 + lw + LOCK.gap, y: LOCK.cy - bh / 2, w: bw, h: bh } : null,
  };
}
