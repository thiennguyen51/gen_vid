/* Cover motion, ported from legacy/app/index.html (render → cover, drawBlock, drawBands, drawArt, drawMV, drawLogos).
   Pure functions of the cover time tl (s) — the Design and Render versions both read them. */
import { clamp, eBack, eIn, eIO, eOut, lerp, mix, ph } from '../_kit/anim';
import { BANDS, FLASH, INK, type Row } from './layout';

/* ---------- background, card, frame, logos ---------- */
export const patternDx = (t: number) => Math.sin(t * .35) * 14;                     // pattern drifts horizontally only
export const cardIn = (tl: number) => ({ a: eOut(ph(tl, 0, .5)), s: lerp(.97, 1, eOut(ph(tl, 0, .6))) });
export const khungIn = (tl: number) => ({ a: eOut(ph(tl, .1, .5)), s: lerp(.96, 1, eOut(ph(tl, .1, .6))) });
export const logosIn = (tl: number) => { const e = eOut(ph(tl, .5, .5)); return { a: e, dy: (1 - e) * 40 }; };

/* ---------- main visual: fixed-size artwork, PSD placement kept as ratios of the frame ---------- */
export function mvPlacement(k: { x0: number; y0: number; x1: number; y1: number }, imgW: number, imgH: number, tl: number) {
  const kw = k.x1 - k.x0, kh = k.y1 - k.y0;
  const h = kh / .755, w = h * imgW / imgH;              // the frame shows the lower 75.5 % of the artwork
  const cx = (k.x0 + k.x1) / 2 + kw * .008, cy = k.y1 + 6 * kh / 952 - h / 2;
  const p = eOut(ph(tl, .25, .7));
  return { cx, cy, w, h, a: p, s: lerp(1.08, 1, p) };   // gentle settle inside the frame
}

/* ---------- text rows: rise from behind a mask, magenta → black; chip wipes up, then lifts once ---------- */
export const TEXT_DELAY = .3, STAGGER = .1;            // cover; a step uses .34 / .09
export type Reveal = { delay: number; stagger: number; lift: boolean };
export const COVER_REVEAL: Reveal = { delay: TEXT_DELAY, stagger: STAGGER, lift: true };
export const STEP_REVEAL: Reveal = { delay: .34, stagger: .09, lift: false };   // step chips never lift
export function rowReveal(row: Row, tl: number, rv: Reveal = COVER_REVEAL, flash = FLASH) {
  const tIn = tl - rv.delay, t0 = row.i * rv.stagger, e = eOut(ph(tIn, t0, .55));
  return {
    e,
    dy: (1 - e) * row.size * 1.3,
    clip: e < 1 ? { top: row.base - row.size * 1.12, h: row.size * 1.5 } : null,
    color: mix(flash, INK, eIO(ph(tIn, t0 + .3, .45))),
    wipe: eOut(ph(tIn, t0 + .5, .35)),                   // chip pulled up from the bottom behind the words
  };
}
const LIFT_K = [0, .32, .68, .9, 1, 1, .95, .9, .73, .45, .09, 0];
export const LIFT_T0 = 1.55;
/** a text block leaving (legacy drawBlock tOut): row j fades and slides up 0.4·size over 0.3 s, rows 0.03 s apart */
export const rowOut = (row: Row, j: number, tOut: number | undefined) => {
  const o = tOut == null || tOut < 0 ? 0 : eIn(ph(tOut, j * .03, .3));
  return { a: 1 - o, dy: -o * row.size * .4 };
};
/** Chip "nhấc nổi" (24 fps curve, once): face moves up-left 0.161h × 0.133h, the thickness shows as a 3D side. */
export function chipLift(tl: number, wipe: number, h: number) {
  const t = tl - LIFT_T0;
  if (wipe < 1 || t <= 0) return null;
  const f = t * 24, i = Math.floor(f);
  const k = i >= LIFT_K.length - 1 ? 0 : lerp(LIFT_K[i], LIFT_K[i + 1], f - i);
  return k > 0 ? { k, dx: h * .161 * k, dy: h * .133 * k, border: .95 * Math.min(1, k * 2), bw: h * .035 } : null;
}
/** Chip face stripes "/": period 0.357h, dark 0.115h (chip .ai); phase 0.256h measured on the PSD exports. */
export const chipStripes = (h: number) => ({ period: h * .357, dark: h * .115, phase: h * .256, radius: h * .055 });
/** 3D side of the lifted chip: darker base, thin light stripes. */
export const sideStripes = (h: number) => ({ period: h * .13, dark: h * .045, phase: -(2 * h) });   // stripes start at x − dx − 2h
export const sideHull = (w: number, h: number, dx: number, dy: number) =>   // polygon in the box (x − dx, top − dy, w + dx, h + dy)
  [[w, 0], [w + dx, dy], [w + dx, h + dy], [dx, h + dy], [0, h]] as [number, number][];

/* ---------- "3 Bands" barcode ---------- */
export const BAND = { cw: 27, ch: 211 / 8, groups: [0, 368, 736], tick: .19 };
function bandHash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
const bandCache = new Map<number, boolean[]>();
/** 5–7 solid cells out of 16, ≤ 4 per column, never 3 stacked */
export function bandPattern(k: number, pat: number) {
  const key = k * 2 + pat, hit = bandCache.get(key); if (hit) return hit;
  const n = 5 + Math.floor(bandHash(key * 31 + 7) * 3), on = new Array<boolean>(16).fill(false);
  const order = [...Array(16).keys()].sort((a, b) => bandHash(key * 97 + a * 13 + 3) - bandHash(key * 97 + b * 13 + 3));
  const colCount = [0, 0]; let placed = 0;
  for (const i of order) {
    if (placed >= n) break;
    const r = i >> 1, c = i & 1;
    if (colCount[c] >= 4) continue;
    if (r >= 2 && on[(r - 1) * 2 + c] && on[(r - 2) * 2 + c]) continue;
    if (r <= 5 && on[(r + 1) * 2 + c] && on[(r + 2) * 2 + c]) continue;
    if (r >= 1 && r <= 6 && on[(r - 1) * 2 + c] && on[(r + 1) * 2 + c]) continue;
    on[i] = true; colCount[c]++; placed++;
  }
  if (bandCache.size > 4000) bandCache.clear();
  bandCache.set(key, on); return on;
}
const bandTick = (t: number) => { const cyc = BAND.tick * 10, c = Math.floor(t / cyc), r = t - c * cyc; return c * 9 + Math.min(8, Math.floor(r / BAND.tick)); };   // 9 changes + 1 hold
/** a: drop-in (alpha + height reveal from the top). cells: null = the PSD artwork, else 3 blocks × 16 cells (true = solid). */
export function bands(tl: number, mv: boolean) {
  const a = eOut(ph(tl, .35, .6)), k = bandTick(Math.max(0, tl - .9)), p = mv ? BANDS.mv : BANDS.icon;
  const cells = k <= 0 ? null : BAND.groups.map((gy, g) => ({ gy, on: bandPattern(k, g === 0 ? 0 : 1) }));   // blocks 2 & 3 share a pattern
  return { a, x: p.x, y: p.y, cells };
}
export const BAND_SOLID = '#FF9DBE';

/* ---------- 3D icon: bounce in, float, hop with the chip lift, soft shadow ----------
   Box fitted to the PSD (P_Sale drawn 291×372, bottom-centre at (1327.5, 877), tilted 15°); other icons keep the
   same visual weight (area-matched, legacy rule). */
export const ICON_BOX = { cx: 1327.5, cy: 691, w: 337.9, h: 400, rot0: 15 };
export function iconMotion(tl: number, imgW: number, imgH: number, box = ICON_BOX) {
  let s = Math.sqrt(box.w * box.h * .8 / (imgW * imgH));
  s = Math.min(s, box.w * 1.3 / imgW, box.h / imgH);
  const w = imgW * s, h = imgH * s;
  const ent = ph(tl, .5, .7), p = eBack(ent);
  const t = tl - .5, k = h / 600;
  const hopT = tl - LIFT_T0 + .04, hop = hopT > 0 && hopT < .5 ? Math.sin(Math.PI * hopT / .5) : 0;
  const land = Math.sin(Math.PI * ph(tl, LIFT_T0 + .54, .22)), sq = .05 * land + .035 * Math.sin(Math.PI * ph(ent, .55, .45));
  const lift = Math.sin(t * 2.4) * 10 * k + hop * 50 * k + (1 - eOut(ent)) * 63 * k;
  const rot = (box.rot0 + (1 - eOut(ent)) * -11 + Math.sin(t * 1.9 + .4) * 2.2 + hop * -5) * Math.PI / 180;
  const sc = lerp(.45, 1, p) * (1 + .013 * Math.sin(t * 3.3));
  const a = clamp(p * 2), foot = box.cy + h / 2;
  const rel = Math.min(1, lift / (60 * k));
  return {
    visible: p > 0, w, h, a, cx: box.cx, foot, lift, rot, sx: sc * (1 + sq), sy: sc * (1 - sq),
    shadow: { a: a * (.16 - .07 * rel), rx: w * .42 * (1 - .25 * rel), cy: foot + 8 * k },
  };
}

