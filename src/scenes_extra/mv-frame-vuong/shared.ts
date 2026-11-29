/* Khung MV vuông — measured on 18_1x1_O1M.mp4 (1080×1080, 25 fps): a 1:1 frame around the 16:9 music video.
   The source cuts straight in; here the frame has an entrance (inFrame, 0 – 1.2 s): the MV window scales / fades in,
   the logo fades in, the title then the chip row rise in (the chip opening from its centre), the credit last; then it
   holds and only the MV plays. Shared by Scene.tsx and canvas.ts. */
import { FS } from '../../scenes/_kit/canvas';
import { eOut, mix, ph } from '../../scenes/_kit/anim';
import { roundPoly } from '../../scenes/_banner/layout';

/** drawn in the source clip's 1080 px units, scaled ×K to the square frame (1200×1200, FRAMES.vuong) */
export const W = 1080, H = 1080, OUT = 1200, K = OUT / W;
export const BG = '#000000', WHITE = '#FFFFFF';   // CSS twins: .root, .txt
export const DURATION = 15;                       // fixed: the source runs the whole MV (255 s); this template keeps 15 s

/** white momo logo (momo/logo.png 253×235 recoloured), ink 64..128 × 44..103 */
export const LOGO = { x: 64, y: 44, w: 64.6, h: 60 };   // CSS twin: .logo

/* ---------- text ---------- */
export const SIG = "'Momo Signature',cursive";
export type TextSpec = { x: number; base: number; size: number; weight: number; maxRight: number };
// title "Ca khúc chiến dịch": Sans 700, cap 57 px (k 145..201), baseline 202
export const TITLE: TextSpec = { x: 54, base: 202, size: 76, weight: 700, maxRight: 1040 };   // CSS twin: .title
// chip: box x 56.5, y 233..341.5 · text Sans 800 (K cap 50 px, 263..312; stems 11–12 px), baseline 313 · pads from the box edges
// CSS twins: .chip (x, top), .chipText (x + padL, text weight)
export const CHIP = { x: 56.5, top: 233, h: 108.5, padL: 3, padR: 20, maxRight: 1040,
  text: { base: 313, size: 67.3, weight: 800 },
  // "/" stripes at 45°: #28199B on #303BD9, 41.1 px apart along x, 13 px wide, the first starting 19.5 px in at the top
  stripes: { period: 41.1, dark: 13, phase: 19.5 } };
/** stripe colour from the chip colour: 60 % toward deep indigo (gives the measured #28199B on #303BD9) */
export const chipStripe = (c: string) => mix(c, '#230272', .6);
// credit: Momo Signature 47 px, #E60000, ink 60..881, baseline 420. Words sit closer than the font's space (0.35 em):
// each word is placed on its own, 0.21 em apart (also keeps DOM = canvas: Chrome kerns around spaces differently in each)
export const CREDIT: TextSpec & { color: string; gap: number } = { x: 56, base: 420, size: 47, weight: 400, maxRight: 1040, color: '#E60000', gap: .21 };   // CSS twin: .credit

export const sansFont = (size: number, weight: number) => `${weight} ${size}px ${FS}`;
export const sigFont = (size: number) => `400 ${size}px ${SIG}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measureText(text: string, font: string) { mctx!.font = font; return mctx!.measureText(text).width; }
/** distance from the top of a CSS line box (line-height = ascent + descent) to the baseline, and its height */
export function lineBoxOf(font: string) {
  mctx!.font = font; const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/** sizes shrink so each line ends before maxRight */
export function layout(v: { title: string; chip: string; credit: string }) {
  const fitSize = (text: string, font: (s: number) => string, s: TextSpec | { size: number }, x: number, extra = 0) => {
    const w = text ? measureText(text, font(100)) : 0, max = ('maxRight' in s ? s.maxRight : CHIP.maxRight) - x - extra;
    return w > 0 ? Math.min(s.size, max * 100 / w) : s.size;
  };
  const ts = fitSize(v.title, z => sansFont(z, TITLE.weight), TITLE, TITLE.x);
  const cs = fitSize(v.chip, z => sansFont(z, CHIP.text.weight), CHIP.text, CHIP.x + CHIP.padL, CHIP.padR);
  const k = cs / CHIP.text.size;                                  // a shrunk chip keeps its proportions (top fixed)
  const chipW = v.chip ? CHIP.padL + measureText(v.chip, sansFont(cs, CHIP.text.weight)) + CHIP.padR * k : 0;
  const words = v.credit.split(/\s+/).filter(Boolean), sig = (z: number) => sigFont(z);
  const credW = (z: number) => words.reduce((w, s, i) => w + measureText(s, sig(z)) + (i ? CREDIT.gap * z : 0), 0);
  const cw = words.length ? credW(100) : 0, crs = cw > 0 ? Math.min(CREDIT.size, (CREDIT.maxRight - CREDIT.x) * 100 / cw) : CREDIT.size;
  let cx = CREDIT.x;
  const credit = words.map(s => { const w = { x: cx, text: s }; cx += measureText(s, sig(crs)) + CREDIT.gap * crs; return w; });
  return {
    title: { x: TITLE.x, base: TITLE.base, font: sansFont(ts, TITLE.weight), size: ts },
    chip: { x: CHIP.x, top: CHIP.top, w: chipW, h: CHIP.h * k, textX: CHIP.x + CHIP.padL, base: CHIP.top + (CHIP.text.base - CHIP.top) * k,
      font: sansFont(cs, CHIP.text.weight), size: cs, stripes: { ...CHIP.stripes, period: CHIP.stripes.period * k, dark: CHIP.stripes.dark * k, phase: CHIP.stripes.phase * k } },
    credit: { words: credit, base: CREDIT.base, font: sigFont(crs), size: crs },
  };
}

/* ---------- MV window: notched card (top-left tab, right edge steps out at y 821, bottom-left step), 16:9 MV cover-fitted ---------- */
export const WIN = { x: 40, y: 486.5, w: 1001, h: 556 };   // CSS twin: .still
export const WIN_PTS: [number, number][] = [[53, 486.5], [1029.5, 486.5], [1029.5, 821], [1041, 821], [1041, 1042.5],
  [125.5, 1042.5], [125.5, 1027], [40, 1027], [40, 506.5], [53, 506.5]];
export const WIN_D = roundPoly(WIN_PTS, 2);
/** object-fit: cover in the window */
export function coverRect(w: number, h: number) {
  const k = Math.max(WIN.w / w, WIN.h / h), dw = w * k, dh = h * k;
  return { x: WIN.x + (WIN.w - dw) / 2, y: WIN.y + (WIN.h - dh) / 2, w: dw, h: dh };
}
/** the MV plays from 0 with the scene; a shorter clip holds its last frame */
export const videoTime = (t: number, dur: number) => isFinite(dur) && dur > 0 ? Math.min(t, dur - .05) : t;

/* ---------- entrance ---------- */
/** rows (title 0, chip 1, credit 2) rise `rise` px into place, ROW.stagger apart; the chip box opens from its centre with
    its row; the window scales ×.94 → 1 and fades in first */
export const IN = { win: { d: .45, scaleD: .6, s0: .94 }, logo: { t0: .1, d: .4 }, row: { t0: .25, stagger: .08, d: .5, fade: .3, rise: 60 },
  chip: { delay: .1, d: .4 }, credit: { t0: .7, d: .5, rise: 30 } };
export function inFrame(t: number) {
  const r = IN.row, row = (i: number) => { const t0 = r.t0 + i * r.stagger; return { a: eOut(ph(t, t0, r.fade)), dy: r.rise * (1 - eOut(ph(t, t0, r.d))) }; };
  return {
    win: { a: eOut(ph(t, 0, IN.win.d)), s: IN.win.s0 + (1 - IN.win.s0) * eOut(ph(t, 0, IN.win.scaleD)) },
    logo: eOut(ph(t, IN.logo.t0, IN.logo.d)),
    title: row(0), chipRow: row(1),
    chipOpen: eOut(ph(t, r.t0 + r.stagger + IN.chip.delay, IN.chip.d)),
    credit: { a: eOut(ph(t, IN.credit.t0, IN.credit.d)), dy: IN.credit.rise * (1 - eOut(ph(t, IN.credit.t0, IN.credit.d))) },
  };
}
/** the window's scale centre */
export const WIN_C = { x: WIN.x + WIN.w / 2, y: WIN.y + WIN.h / 2 };
