/* Donation end card ("0603_Donation_1080x1920", 25 fps): from the cut at 26.56 s to the end (33 s). Scene t = clip t − 26.56.
   Frame (same in 0–2 s): pale pink outer #FDEBF4 with wavy darker bands (#FBE0EC, 54.6 px period, flat for x > 950,
   fading out toward x 450), a notched hot-pink card (40…1041 × 167…1877, notches for the logo, top-right corner and the
   "HEO ĐẤT MOMO" badge), MoMo logo 92×85 at (40, 167), badge 272×106 at (36, 1777).
   Card content: big light-pink heart (outline #EA3285 4.5 px) with an ECG trace, a white 2-line headline, the piggy + kid
   illustration (two cut-out pictures with their ground shadows). Card and heart are "stitched" (stitchD below).

   Motion (25 fps reads):
     heart     zooms out ×3.1 → 1 about (539, 988) from −0.02 s, 0.56 s, cubic-bezier(.25, .5, .1, 1) (cusp y ±4 px);
               then beats with the ECG: ×1.1 up in 0.18 s (ease), ×1.1 → 1 from +0.16 s in 0.44 s (cubic-in)
     ECG       a "trim path" (white, 9 px, round): head 0 → 1 of the length in 0.43 s (cubic-bezier(.3, 0, .7, 1)), tail the
               same 0.36 s later; every 1.096 s from 0.445 s (head at 290 px in 27.04 / 29.24 / 32.52 s). It is scaled with
               the heart (right end 822 → 802 px while the beat relaxes).
     people   slide in from 0.10 s, 0.48 s, same curve as the heart: piggy from −468 px (left), kid from +185 px (right)
               (kid left edge ±2 px); hidden before (not on the card at 26.64 s)
     headline  each line rises 76 px with the same curve in 0.44 s, line 1 from 0.27 s, line 2 0.08 s later (±1 px)
   Shared by the Design (Scene.tsx) and Render (canvas.ts) versions. */
import { FD } from '../../scenes/_kit/canvas';
import { EASE, cubicBezier, ph } from '../../scenes/_kit/anim';
import { palette, roundPoly } from '../../scenes/_banner/layout';

/* ---------- fonts + text measuring (Momo Trust Display headline) ----------
   Positions come from canvas metrics, which are the font's own metrics in CSS too (a line box with line-height =
   ascent + descent puts the baseline at top + ascent). */
export const FSIG = "'Momo Signature',cursive";
export type Fam = 'D' | 'SIG';
export const fontOf = (fam: Fam, size: number) => `400 ${size}px ${fam === 'D' ? FD : FSIG}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, fam: Fam, size: number) { mctx!.font = fontOf(fam, size); return mctx!.measureText(text).width; }
/** CSS line box of the font: ascent (top → baseline) and height */
export function lineBox(fam: Fam, size: number) {
  mctx!.font = fontOf(fam, size); const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/* ---------- "stitched" texture of the card and heart fills ----------
   Parallel wavy lines of short dashes, like the satin stitches of the clip (lines ~6.5 px apart rising ~30° to the right,
   waving with a ~400 px period). Not traced from the clip — an approximation of its look. Path data shared by the SVG
   (Design) and Path2D (Render) versions; the dashes come from stroke-dasharray / setLineDash (both restart the pattern on
   each sub-path; each line starts at a different offset so the dashes do not line up). */
export type Stitch = { S: number; A: number; L: number; theta: number; step: number };

/** lines covering the rect (x0, y0, w, h) */
export function stitchD(x0: number, y0: number, w: number, h: number, o: Stitch) {
  const th = o.theta * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), cx = x0 + w / 2, cy = y0 + h / 2;
  const hu = (Math.abs(w * c) + Math.abs(h * s)) / 2 + o.A, hv = (Math.abs(w * s) + Math.abs(h * c)) / 2 + o.A;
  const parts: string[] = [];
  for (let j = Math.floor(-hv / o.S); j <= Math.ceil(hv / o.S); j++) {
    const v0 = j * o.S, u0 = -hu - (((j * 2.3) % 6.6) + 6.6) % 6.6;
    let d = '';
    for (let u = u0, i = 0; u <= hu + o.step; u += o.step, i++) {
      const v = v0 + o.A * Math.sin(2 * Math.PI * u / o.L);
      d += `${i ? 'L' : 'M'}${(cx + u * c - v * s).toFixed(1)} ${(cy + u * s + v * c).toFixed(1)}`;
    }
    parts.push(d);
  }
  return parts.join('');
}

export const W = 1080, H = 1920, DURATION = 6.44;
export const OUTER = '#FDEBF4', BAND = '#FBE0EC', SHADOW = '#D9248A';
/** the outer ground + its wavy bands in the clip's colour set: the source's pinks for Hồng, else the set's bg / muted */
export const groundOf = (theme: string) => !theme || theme === 'hong' ? { outer: OUTER, band: BAND } : { outer: palette(theme).bg, band: palette(theme).muted };
export const POP = cubicBezier(.25, .5, .1, 1);

/* ---------- frame ---------- */
export const CARD_D = roundPoly([[152, 167], [986, 167], [986, 306], [1041, 306], [1041, 1877], [347, 1877], [347, 1745], [40, 1745], [40, 267], [152, 267]], 10);
export const LOGO = { x: 40, y: 167, w: 92, h: 85 };
export const BADGE = { x: 36, y: 1777, w: 272, h: 106 };
/** outer bands: centres 41 + 54.6 k, 26 px thick; left of x 950 they wave (−37 px at x 750, 0 at 550, +37 at 350) */
export const BANDS_D = (() => {
  const yc = (x: number) => x < 950 ? -37 * Math.sin(2 * Math.PI * (950 - x) / 800) : 0, f = (v: number) => v.toFixed(1);
  let d = '';
  for (let k = -1; k <= 36; k++) {
    const c = 41 + 54.6 * k, xs = Array.from({ length: 91 }, (_, i) => i * 12);
    d += xs.map((x, i) => `${i ? 'L' : 'M'}${x} ${f(c + yc(x) - 13)}`).join('') + xs.reverse().map(x => `L${x} ${f(c + yc(x) + 13)}`).join('') + 'Z';
  }
  return d;
})();
export const BAND_FADE = { x0: 450, x1: 1080 };      // band opacity 0 → 1 along x

/* ---------- heart (rest geometry: outline centre line; lobes = circles r 204 at (cx ± 189, 834), tip 1348) ---------- */
export const HEART = { cx: 539.25, ax: 539.25, ay: 988, lw: 4.5 };
export const HEART_D = (() => {
  const c = HEART.cx, f = (v: number) => +v.toFixed(2), ny = 834 - Math.sqrt(204 ** 2 - 189 ** 2);
  return `M${f(c)} ${f(ny)}A204 204 0 0 1 ${f(c + 393)} 834C${f(c + 393)} 1056 ${f(c + 197.7)} 1238.4 ${f(c)} 1348`
    + `C${f(c - 197.7)} 1238.4 ${f(c - 393)} 1056 ${f(c - 393)} 834A204 204 0 0 1 ${f(c)} ${f(ny)}Z`;
})();
export const ECG_PTS: [number, number][] = [[266, 962], [409, 961], [415, 953], [425, 978.5], [448, 928], [478, 1013], [514.5, 868],
  [553.5, 1063.5], [589.5, 914], [614.5, 1006], [639, 941.5], [655, 981.5], [667.5, 954], [675.5, 965], [798, 965]];
export const ECG_D = ECG_PTS.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
export const ECG_LEN = ECG_PTS.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - ECG_PTS[i][0], p[1] - ECG_PTS[i][1]), 0);
export const ECG_W = 9;

/* stitched texture of the card and of the heart: both fixed on the frame (the heart's stitches keep their size while it
   zooms ×2.5 — only its outline cuts them), the heart's lighter and sparser; same lines, other dashes */
export const STITCH = { S: 6.5, A: 24, L: 400, theta: -30, step: 20 };
export const STITCH_D = stitchD(40, 167, 1001, 1710, STITCH);
export const CARD_STITCH = { w: 2.2, dash: [6, 2.6], k: .5 };
export const HEART_STITCH = { w: 1.6, dash: [4, 4.6], k: .16 };
export const STITCH_INK = '#E0408F';      // dash colour = mix(fill, STITCH_INK, k): #F070AA on the card, #F0B4CC on the heart

/* ---------- text ---------- */
export const TEXT = { cx: 549.5, size: 81.7, bases: [436, 535], rise: 76, d: .44, starts: [.27, .35] };

/* ---------- people (default pictures cut from 30 s; slots = their boxes at rest; pictures sit bottom-centre) ---------- */
export const PEOPLE = {
  left: { x: 114, y: 1095, w: 498, h: 502, dx0: -468, shadow: { cx: 316, cy: 1597, rx: 193, ry: 18 } },
  right: { x: 659, y: 998, w: 327, h: 602, dx0: 185, shadow: { cx: 707, cy: 1597, rx: 278, ry: 18 } },
  t0: .10, d: .48,
};

/* ---------- motion ---------- */
const CYCLE = { t0: .445, period: 1.096 };
const ECG_HEAD = cubicBezier(.3, 0, .7, 1);
/** current beat cycle: time since its start (null before the first) */
function beat(t: number) {
  if (t < CYCLE.t0 - .01) return null;
  const k = Math.max(0, Math.floor((t - CYCLE.t0 + .01) / CYCLE.period));
  return t - (CYCLE.t0 + k * CYCLE.period);
}
export function heartScale(t: number) {
  const zoom = 1 + 2.1 * (1 - POP(ph(t, -.02, .56)));
  const b = beat(t);
  const pulse = b === null ? 1 : 1 + .1 * EASE.ease.fn(ph(b, -.01, .18)) * (1 - EASE.in.fn(ph(b, .16, .44)));
  return zoom * pulse;
}
/** visible part of the ECG as lengths along it [from, to] (null = nothing) */
export function ecgTrim(t: number): [number, number] | null {
  const b = beat(t);
  if (b === null || b < 0) return null;
  const to = ECG_HEAD(ph(b, 0, .43)), from = ECG_HEAD(ph(b, .36, .43));
  return to - from > 1e-4 ? [from * ECG_LEN, to * ECG_LEN] : null;
}
export const peopleDx = (t: number, dx0: number) => dx0 * (1 - POP(ph(t, PEOPLE.t0, PEOPLE.d)));
export const textDy = (t: number, i: number) => TEXT.rise * (1 - POP(ph(t, TEXT.starts[i], TEXT.d)));

/** picture inside a slot: object-fit contain, object-position bottom centre */
export function slotRect(s: { x: number; y: number; w: number; h: number }, iw: number, ih: number) {
  const k = Math.min(s.w / iw, s.h / ih), w = iw * k, h = ih * k;
  return { x: s.x + (s.w - w) / 2, y: s.y + s.h - h, w, h };
}
