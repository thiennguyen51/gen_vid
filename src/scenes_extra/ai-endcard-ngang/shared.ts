/* Layout of the end card, shared by Scene.tsx and canvas.ts: pink bold headline rows + a regular row and the
   label pill, over footage. Measured on the end card of 0331 Demo AI.mp4 (15.5–18 s, 2560×1440 read ×0.75).

   Text syntax (every text field): one row per line; the parts between * are pink, e.g.
     "Xây *\"bức tường xanh\"*"   →  Xây (ink) + "bức tường xanh" (pink). */
import { FS } from '../../scenes/_kit/canvas';
import { eBack, eIO, eOut, lerp, mix, ph } from '../../scenes/_kit/anim';
import type { Values } from './config';

/* ---------- rich text ---------- */
export type Run = { text: string; pink: boolean };
/** "*" toggles pink; a line without "*" is all ink */
export function parseRich(line: string): Run[] {
  const out: Run[] = [];
  line.split('*').forEach((s, i) => { if (s) out.push({ text: s, pink: i % 2 === 1 }); });
  return out;
}
export const rowsOf = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/* ---------- measuring (Momo Trust Sans, any weight) ---------- */
export const sansFont = (size: number, weight: number) => `${weight} ${size}px ${FS}`;
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, size: number, weight: number) { mctx!.font = sansFont(size, weight); return mctx!.measureText(text).width; }
/** CSS line box with line-height = ascent + descent: the baseline is `asc` below its top */
export function lineBox(size: number, weight: number) {
  mctx!.font = sansFont(size, weight); const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/* ---------- rows ---------- */
export type RunBox = Run & { x: number };
export type Row = { i: number; base: number; size: number; weight: number; runs: RunBox[]; w: number };
/** a run of a row, placed (x, baseline) with its font and colour */
export type Piece = { x: number; base: number; size: number; weight: number; text: string; color: string; row: number; pink: boolean };

function rowOf(line: string, i: number, x: number, base: number, size: number, weight: number): Row {
  let cx = x;
  const runs = parseRich(line).map(r => { const b = { ...r, x: cx }; cx += measure(r.text, size, weight); return b; });
  return { i, base, size, weight, runs, w: cx - x };
}

/** 0331 end card (2560×1440 read ×0.75): pink bold headline from x ≈ 121 (caps 91, rows 125.25 apart, first baseline
    212.6), regular ink row 139.5 below (ascender 76.5); no card. AI-generated lettering: sizes fitted to the row widths. */
export const END = { x: 111, base0: 212.6, size: 126, weight: 700, lh: 125.25, sub: { size: 100, weight: 400, lh: 125.25, gap: 139.5 } };
export function endRows(head: string[], sub: string[]): Row[] {
  const last = END.base0 + (Math.max(1, head.length) - 1) * END.lh;
  return [
    ...head.map((l, i) => rowOf(l, i, END.x, END.base0 + i * END.lh, END.size, END.weight)),
    ...sub.map((l, j) => rowOf(l, head.length + j, END.x, last + END.sub.gap + j * END.sub.lh, END.sub.size, END.sub.weight)),
  ];
}

/* ---------- colours ---------- */
/** 0331 end card: headline pink #FD6594, row ink #000 */
export const END_COLORS = { pink: '#FD6594', ink: '#000000' };

/* ---------- label pill: white part with the label, pink square with the white momo logo ---------- */
export type PillSpec = { x: number; y: number; h: number; ink: string };
/** proportions read on 0401 (h 102) and 0331 (h 133): label ink from 0.34 h, 0.565 h bold (ink 2.73 h wide), square 0.24 h after
    its advance; pink square 1.255 h wide; logo 0.58 h */
export const PILL = { padL: .34, gap: .3, sq: 1.255, logo: .58, r: .12, size: .565, ring: 3 };
/** PILL.ring and these fills also in .pill, .square (scene.module.css) */
export const PILL_FILL = { edge: '#FCEEF3', mid: '#FFFFFF', sq0: '#EE5387', sq1: '#A41258', ring: 'rgba(255,222,236,.9)' };
export const LOGO_WHITE = '/momo/callout/logo_white.png';
export function pillGeom(P: PillSpec, label: string, align: 'left' | 'right' = 'left') {
  const size = P.h * PILL.size, tw = measure(label, size, 700);
  const wWhite = P.h * PILL.padL + tw + P.h * PILL.gap, w = wWhite + P.h * PILL.sq;
  const x = align === 'left' ? P.x : P.x - w;
  const lw = P.h * PILL.logo, lh = lw * 235 / 253;
  return {
    x, y: P.y, w, h: P.h, r: P.h * PILL.r, size, textX: x + P.h * PILL.padL, base: P.y + P.h / 2 + P.h * .43 / 2,
    sq: { x: x + wWhite, w: P.h * PILL.sq }, logo: { x: x + wWhite + (P.h * PILL.sq - lw) / 2, y: P.y + (P.h - lh) / 2, w: lw, h: lh },
  };
}

/* ---------- this scene ---------- */
/** pill in the bottom-right corner, as in callout-ngang: right edge 1888 (32 px from the frame edge), bottom 1016, 133 tall
    (0331 ×0.75 had it bottom-left, under the rows) */
export const PILL_AT = { x: 1888, y: 1016 - 133, h: 133, ink: '#000000' };
export function layoutOf(v: Values) {
  const rows = endRows(rowsOf(v.headline), rowsOf(v.sub));
  const pieces = rows.flatMap(r => r.runs.map(u => ({ x: u.x, base: r.base, size: r.size, weight: r.weight, text: u.text, color: u.pink ? v.pink : v.ink, row: r.i, pink: u.pink })));
  return { pieces, rows: rows.length, pill: pillGeom(PILL_AT, v.label, 'right') };
}

/* ---------- entrance (the source cuts straight in; added in the MoMo motion vocabulary) ----------
   footage pushes in ×1.06 → ×1 (0 – 0.6 s, ease-out); rows rise 40 px one after another (from 0.12 s, 0.08 s apart,
   0.45 s ease-out, fading in over the first 40 %), ink runs flash pink → ink as they land (0.15 s after, 0.3 s); the pill
   pops last (0.1 s after the last row: scale 0.8 → 1 with a slight overshoot, fade over 0.15 s). Done by ~0.9 s, then holds. */
export const IN = { push: { k0: 1.06, dur: .6 }, row: { t0: .12, stagger: .08, dur: .45, dy: 40, fade: .4 }, flash: { delay: .15, dur: .3 }, pill: { gap: .1, dur: .45, s0: .8, fade: .15 } };
export const footageK = (t: number) => lerp(IN.push.k0, 1, eOut(ph(t, 0, IN.push.dur)));
/** a row's rise: opacity, offset (px down), and the colour of an ink run (pink → ink) */
export function rowIn(t: number, row: number, pink: string, ink: string) {
  const R = IN.row, t0 = R.t0 + row * R.stagger, u = ph(t, t0, R.dur);
  return { a: Math.min(1, u / R.fade), dy: (1 - eOut(u)) * R.dy, ink: mix(pink, ink, eIO(ph(t, t0 + IN.flash.delay, IN.flash.dur))) };
}
/** the pill's pop: opacity, scale (about its centre) */
export function pillIn(t: number, rows: number) {
  const P = IN.pill, t0 = IN.row.t0 + Math.max(0, rows - 1) * IN.row.stagger + IN.row.dur * .5 + P.gap, u = ph(t, t0, P.dur);
  return { a: ph(t, t0, P.fade), s: lerp(P.s0, 1, eBack(u)) };
}
/** a piece as drawn at t: its colour (ink runs flashing) and offset; null before it shows */
export function pieceAt(p: Piece, t: number, pink: string, ink: string) {
  const r = rowIn(t, p.row, pink, ink);
  return r.a <= 0 ? null : { ...p, base: p.base + r.dy, color: p.pink ? p.color : r.ink, a: r.a };
}
