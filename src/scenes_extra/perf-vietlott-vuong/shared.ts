/* "MUA VIETLOTT TRÊN MOMO" (techday ad 24, 1200×1200, 6 s @ 25 fps) — layout + motion, shared by Scene.tsx and canvas.ts.
   Read frame by frame from the source:
     0 – 0.44   headline words pop in one by one (0, .12, .28, .44 s) while the whole block zooms ×1.10 → ×1.30
                about (607, 566) (0 – .62 s, bezier .3 0 .1 1); light rays of the stage behind it (background image)
     .6 – .92   dotted divider grows from the centre, subline fades in (.72 – .82)
     .65 – 1.41 block shrinks to ×1 (bezier .3 0 .2 1) and rises to the top (.67 – 1.29, bezier .5 0 .1 1)
     1.0 – 1.86 jackpot sign: pops in at ×.43 tilted 3.5°, grows to ×1.28 (1.0 – 1.46), drifts to ×1.244 (– 1.67), settles
                to ×1 / 0° (1.67 – 1.86, bezier .6 0 .8 1); number rolls 65 → 80 (1.0 – 1.72, linear, rounded);
                confetti bursts from behind it (1.1 s) and keeps falling; chase lights run round the frame
     1.52 – 2.14 coins slide in from the sides (bezier .4 1 .6 1) with the sign's scale
     2.63 – 3.09 "MUA NGAY" rises from below (y 1240 → 1025, bezier .1 1 .6 1)
     4.48       cut to the logo lockup on flat pink, still to 6 s
   The Design version's copies of the fixed numbers (ANCHOR, HEAD.div, SIGN, COINS, BTN) are in scene.module.css —
   change both. */
import type { CSSProperties } from 'react';
import { palette } from '../../scenes/_banner/layout';
import { cubicBezier, lerp, ph } from '../../scenes/_kit/anim';
import { FD, FS } from '../../scenes/_kit/canvas';

/* ---------- text: weighted fonts (Momo Trust Sans 200–800 / Display / system Arial), measured with one canvas context
   so the Design (DOM) and Render (canvas) versions place every run at the same x ---------- */

/** S = Momo Trust Sans, D = Momo Trust Display, A = Arial Bold look (Liberation Sans on Linux, metric-compatible) */
export type Fam = 'S' | 'D' | 'A';
const FA = "Arial,'Liberation Sans',Helvetica,sans-serif";
export function famCss(f: Fam) {
  if (f === 'D') return FD;
  return f === 'A' ? FA : FS;
}
export const fontStr = (f: Fam, size: number, weight = 400) => `${weight} ${size}px ${famCss(f)}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measureW(text: string, f: Fam, size: number, weight = 400) {
  mctx!.font = fontStr(f, size, weight); return mctx!.measureText(text).width;
}
/** CSS line box of the font (half-leading model): ascent above the baseline, height */
export function lineBoxOf(f: Fam, size: number, weight = 400) {
  mctx!.font = fontStr(f, size, weight); const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/** a run of text placed by its baseline (DOM): same metrics as ctx.fillText(text, x, base) */
export type Run = { x: number; base: number; text: string; f: Fam; size: number; weight: number; color: string };
/** the measured part of a run's style, for an element with the `.run` class of scene.module.css (absolute,
    white-space pre): left, top = baseline − ascent, height, font (its shorthand leaves line-height normal) */
export function runAt(r: Omit<Run, 'text' | 'color'>): CSSProperties {
  const lb = lineBoxOf(r.f, r.size, r.weight);
  return { left: r.x, top: r.base - lb.asc, height: lb.h, font: fontStr(r.f, r.size, r.weight) };
}

/** "MUA "VIETLOTT"" → words, the quoted ones flagged (accent colour / chip) */
export function wordsOfLine(line: string): { text: string; hot: boolean }[] {
  const out: { text: string; hot: boolean }[] = [];
  let hot = false;
  for (const part of line.split(/(["“”])/)) {
    if (/^["“”]$/.test(part)) { hot = !hot; continue; }
    for (const w of part.split(' ')) if (w) out.push({ text: w, hot });
  }
  return out;
}
export const linesOf = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/* ---------- the ad ---------- */
export const VL = { W: 1200, H: 1200, DUR: 6, END: 4.48 };
const bz = (x1: number, y1: number, x2: number, y2: number) => cubicBezier(x1, y1, x2, y2);
const E = { zoom: bz(.3, 0, .1, 1), shrink: bz(.3, 0, .2, 1), rise: bz(.5, 0, .1, 1), grow: bz(.2, .2, .1, 1),
  settle: bz(.6, 0, .8, 1), coin: bz(.4, 1, .6, 1), btn: bz(.1, 1, .6, 1) };

/* ---------- fonts: sizes from the cap heights measured on the source; the source's geometric sans is ~8–13 % wider than
   Momo Trust Sans at the same cap height, so `k` enlarges it to the source's line widths (headline 622 px, subline 689,
   "Săn Jackpot" 338, "MUA NGAY" 290). Arial Bold (number line) matches as is. ---------- */
export const F = {
  head: { f: 'S' as Fam, w: 800, cap: 58 * 1.076 },
  sub: { f: 'S' as Fam, w: 600, cap: 24 * 1.1 },
  pill: { f: 'S' as Fam, w: 700, cap: 37 * 1.1 },
  pre: { f: 'A' as Fam, w: 700, cap: 88 },      // "Hơn"
  big: { f: 'A' as Fam, w: 700, cap: 120 },     // "80 TỶ"
  btn: { f: 'S' as Fam, w: 800, cap: 38 * 1.054 },
};
const capCache = new Map<string, number>();
let mc: CanvasRenderingContext2D | null = null;
/** CSS font family of a Fam, as measured for the cap height */
function capFamily(f: Fam) {
  if (f === 'A') return "Arial,'Liberation Sans',Helvetica,sans-serif";
  return f === 'D' ? "'Momo Trust Display'" : "'Momo Trust Sans'";
}
/** font size whose capital H is `cap` px tall */
export function sizeFor(s: { f: Fam; w: number; cap: number }) {
  const k = `${s.f}${s.w}`;
  let r = capCache.get(k);
  if (!r) {
    mc ??= document.createElement('canvas').getContext('2d')!;
    const fam = capFamily(s.f);
    mc.font = `${s.w} 100px ${fam}`;
    r = mc.measureText('H').actualBoundingBoxAscent / 100;
    if (!(r > .4 && r < 1)) r = .7;
    if (document.fonts.check(`${s.w} 100px ${fam}`)) capCache.set(k, r);
  }
  return s.cap / r;
}

/* ---------- headline block, in its final place (local coords = frame coords after 1.41 s) ---------- */
export const HEAD = { cx: 598, base: [186, 281], subBase: 356, subCx: 600, div: { y: 306.5, cx: 600.5, w: 695, d: 3.4, period: 6.68 } };
const ANCHOR = { x: 607.5, y: 213 }, ZOOM_Y = 566;

/** block transform: frame = (Ax, Ay) + (local − ANCHOR)·s */
export function blockT(t: number) {
  const s = t < .65 ? lerp(1.098, 1.304, E.zoom(ph(t, 0, .62))) : lerp(1.304, 1, E.shrink(ph(t, .65, .76)));
  return { ax: ANCHOR.x, ay: lerp(ZOOM_Y, ANCHOR.y, E.rise(ph(t, .67, .62))), s, lx: ANCHOR.x, ly: ANCHOR.y };
}
/** word k (reading order) pops in at 0, .12, .28, .44 … */
export const wordT = (k: number) => Math.max(0, .16 * k - .04);

export type HeadLayout = { words: (Run & { k: number })[]; sub: Run | null };
export function headLayout(headline: string, sub: string, ink: string, accent: string): HeadLayout {
  const hs = sizeFor(F.head), words: (Run & { k: number })[] = [];
  let k = 0;
  linesOf(headline).slice(0, 2).forEach((line, li) => {
    const ws = wordsOfLine(line), sp = measureW(' ', F.head.f, hs, F.head.w);
    const total = ws.reduce((a, w, i) => a + measureW(w.text, F.head.f, hs, F.head.w) + (i ? sp : 0), 0);
    let x = HEAD.cx - total / 2;
    for (const w of ws) {
      words.push({ k: k++, x, base: HEAD.base[li], text: w.text, f: F.head.f, size: hs, weight: F.head.w, color: w.hot ? accent : ink });
      x += measureW(w.text, F.head.f, hs, F.head.w) + sp;
    }
  });
  const ss = sizeFor(F.sub);
  const subRun = sub.trim() ? { x: HEAD.subCx - measureW(sub.trim(), F.sub.f, ss, F.sub.w) / 2, base: HEAD.subBase, text: sub.trim(), f: F.sub.f, size: ss, weight: F.sub.w, color: ink } : null;
  return { words, sub: subRun };
}
/** dotted divider: centre-out width 0..1 (.6 – .92 s); subline fades in (.7 – .84 s) rising 45 px (.69 – 1.01 s) */
export const dividerK = (t: number) => { const u = ph(t, .6, .32); return u * (1.4 - .4 * u); };
export const subA = (t: number) => ph(t, .7, .14);
const subRise = bz(.4, .2, .3, 1);
export const subDy = (t: number) => 45 * (1 - subRise(ph(t, .69, .32)));
export function dividerDots(k: number) {
  const D = HEAD.div, half = D.w * k / 2, n = Math.floor(D.w / D.period), x0 = D.cx - (n - 1) * D.period / 2, out: number[] = [];
  for (let i = 0; i < n; i++) { const x = x0 + i * D.period; if (Math.abs(x - D.cx) <= half) out.push(x); }
  return out;
}

/* ---------- jackpot sign (final place) ---------- */
export const SIGN = {
  outer: { x: 178, y: 431, w: 846, h: 490, r: 30 },
  inner: { x: 230, y: 480, w: 746, h: 393, r: 17 },
  pill: { x: 395, y: 514, w: 400, h: 77, cx: 598, base: 569.5 },
  big: { cx: 609.5, base: 744, gap: .75 },      // space "80"→"TỶ" is 3/4 of a space (45 px gap measured)
  hl: [440, 884],                                // white highlight lines across the frame (top, bottom band)
  logos: { x: 246, y: 766, w: 706, h: 88 },
  bulbR: 11,
  center: { x: 601, y: 676 },
};
/** sign transform: scale s and rotation (deg) about (cx, cy) — the sign is drawn in its final place, then
    translate(cx − SIGN.center) + rotate + scale about the centre; a: visible */
export function signT(t: number) {
  let s: number;
  if (t < 1.44) s = lerp(.43, 1.284, E.grow(ph(t, 1.0, .46)));
  else if (t < 1.67) s = lerp(1.284, 1.244, ph(t, 1.44, .23));
  else s = lerp(1.244, 1, E.settle(ph(t, 1.67, .19)));
  const k = ph(1.284 - s, 0, .284) * (t >= 1.44 ? 1 : 0);           // 0 while big → 1 when settled
  // tilt: ~4° clockwise (with a little perspective, left out), straightening 1.0 – 1.8 s (3.4° at 1.08, 2° at 1.32)
  return { vis: t >= .98, s, rot: 4 * (1 - ph(t, 1.0, .8)) ** 1.5, cx: lerp(610, SIGN.center.x, k), cy: lerp(692, SIGN.center.y, k) };
}
export function jackpotNumber(t: number, from: string, to: string) {
  const a = parseFloat(from), b = parseFloat(to);
  if (!isFinite(a) || !isFinite(b)) return to;
  return String(Math.round(lerp(a, b, ph(t, 1.0, .72))));
}

/** bulbs clockwise from the top-left: top row 11, right column 6, bottom row 10, left column 6 */
export const BULBS: [number, number][] = [
  ...Array.from({ length: 11 }, (_, i) => [248 + 70.4 * i, 456] as [number, number]),
  ...Array.from({ length: 6 }, (_, i) => [999, 488 + 70.4 * i] as [number, number]),
  ...Array.from({ length: 10 }, (_, i) => [914 - 70.2 * i, 897] as [number, number]),
  ...Array.from({ length: 6 }, (_, i) => [203, 842 - 70 * i] as [number, number]),
];
/** chase: 3 lit pairs 11 bulbs apart running clockwise (12.5 bulbs/s, then 10/s after two all-on flashes) */
export function bulbLit(t: number): boolean[] {
  const n = BULBS.length;
  if ((t >= 2.24 && t < 2.36) || (t >= 2.48 && t < 2.6)) return BULBS.map(() => true);
  const head = t < 2.4 ? 8 + Math.floor((t - 1.92) * 12.5) : 4 + Math.floor((t - 2.6) * 10);
  return BULBS.map((_, i) => { const d = (((head - i) % 11) + 11) % 11; return d <= 1 && i < n; });
}

/** coins: offset (dx) slid in from the sides, drawn in the sign group */
export const COINS = { l: { x: 105, y: 845, w: 270, h: 150 }, r: { x: 897, y: 739, w: 215, h: 236 } };
export const coinDx = (t: number) => lerp(-409, 0, E.coin(ph(t, 1.52, .62)));
export const coinsVis = (t: number) => t >= 1.52;

/* ---------- CTA button ---------- */
export const BTN = { x: 410.5, w: 371, h: 100, r: 14, cx: 596, baseDy: 71.5 };
export const btnY = (t: number) => lerp(1240, 1024.5, E.btn(ph(t, 2.63, .46)));

/* ---------- confetti: seeded paper pieces bursting from behind the sign at 1.1 s, then fluttering down ---------- */
function rnd(i: number) { let n = (i * 2654435761) >>> 0; n ^= n >>> 15; n = Math.imul(n, 0x2c1b3c6d); n ^= n >>> 12; n = Math.imul(n, 0x297a2d39); n ^= n >>> 15; return (n >>> 0) / 4294967296; }
export type Piece = { x: number; y: number; w: number; h: number; rot: number; flip: number; color: string };
const CONF_COLORS = ['#F06AA8', '#F48CBD', '#E9559B', '#F7A8CC'];
/** launch angle of a piece: upwards, else sideways-down to the right / left (r: the piece's seeded randoms) */
function burstAngle(r: (k: number) => number, up: boolean) {
  if (up) return -Math.PI * (.08 + .84 * r(5));
  return r(5) < .5 ? .1 + .5 * r(6) : Math.PI - .6 + .5 * r(6);
}
export function confetti(t: number): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < 26; i++) {
    const r = (k: number) => rnd(i * 7 + k), t0 = 1.08 + r(1) * .12, u = t - t0;
    if (u <= 0) continue;
    // radial burst from behind the sign's top edge (mostly upwards, a few sideways / down), drag, then a fluttering fall
    const x0 = 300 + r(2) * 600, y0 = 420 + r(3) * 60;
    const up = r(4) < .82, ang = burstAngle(r, up);
    const sp = 1300 + r(7) * 1300, tau = .2 + r(8) * .14, fall = 130 + r(9) * 220;      // speed, drag time constant, terminal speed
    const dragK = 1 - Math.exp(-u / tau);
    const x = x0 + Math.cos(ang) * sp * tau * dragK + Math.sin(u * (1.6 + r(10) * 2) + r(11) * 6) * (14 + r(12) * 22);
    const y = y0 + Math.sin(ang) * sp * tau * dragK + fall * Math.max(0, u - tau * .6);
    if (y > 1260 || x < -60 || x > 1260) continue;
    out.push({ x, y, w: 16 + r(13) * 16, h: 20 + r(14) * 14, rot: r(15) * 360 + u * (90 + r(16) * 260) * (r(17) < .5 ? -1 : 1),
      flip: Math.cos(u * (4 + r(18) * 7) + r(19) * 6), color: CONF_COLORS[Math.floor(r(20) * CONF_COLORS.length)] });
  }
  return out;
}

/** the end's background: the colour set's `wave` (Hồng ≈ the source's #FBCDDD) */
export const endBgOf = (theme: string) => palette(theme).wave;
