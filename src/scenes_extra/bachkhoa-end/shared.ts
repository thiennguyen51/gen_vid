/* End card of bachkhoa1 15.24 – 22.84 s (same in bachkhoa2 19.1 s): black, headline left, phone with the app
   screenshot right in a notched glow card. Measured at 16.8 / 20 s:
   headline Display 76 px, letter-spacing −3.1 px, x 66.2, baselines 125 / 209 / 293, white + pink typed words;
   glow card notched (995, 65) – (1863, 1022), notches 77×38 / 58×53 / 60.5×46.5, r 5, 1.5 px white .35 outline,
   black + radial pink (#DE3E8E) glow, ellipse 660×880 about (1455, 1060); phone 639 wide at (1116, 95.5), r 100
   (grey rim 12 px, black bezel 14 px), screen 589 wide at (1142, 116), r 78, clipped by the glow card.
   The Design version's fixed numbers are mirrored in scene.module.css (change both). */
import { FD } from '../../scenes/_kit/canvas';
import { cubicBezier, mix, ph } from '../../scenes/_kit/anim';
import { notchD, type Notched } from '../../scenes/_momo/layout';
import { palette } from '../../scenes/_banner/layout';
import { recolorUrl } from '../../scenes/_kit/recolor';
import { parseBoxes } from '../../scenes/_kit/types';
import type { Values } from './config';

export const ASSET = {
  logo: '/momo/bachkhoa/logo.png',        // white momo logo on black, cropped 102×94 at (69, 924)
  bandTex: '/momo/bachkhoa/band_tex.png', // one texture cell of /momo/bands.png (27×26) recoloured #EA3C95, alpha ×1.45
};

/* ---------- footer (on black): the end card shows the logo + badge of the bachkhoa card footer ×1.04
   (logo 67–168 × 928–1020, badge 210–451 × 928–1021) ---------- */
export type Rect = { x: number; y: number; w: number; h: number };
export const FOOTER = {
  end: { logo: { x: 64.9, y: 925.9, w: 106.1, h: 97.8 }, badge: { x: 207.9, y: 925.9, w: 247.5, h: 97.8 } },
} satisfies Record<string, { logo: Rect; badge: Rect }>;

/* ---------- text: one line of the config = one row; *…* (or **…**) = pink typed words. ---------- */
export type RunKind = 'base' | 'script' | 'bold';

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function metrics(text: string, font: string) {
  mctx!.font = font;
  const m = mctx!.measureText(text), b = mctx!.measureText('Hg');
  return { w: m.width, inkL: m.actualBoundingBoxLeft, inkR: m.actualBoundingBoxRight, asc: b.fontBoundingBoxAscent, desc: b.fontBoundingBoxDescent };
}

export function parseRuns(line: string): { text: string; kind: RunKind }[] {
  const out: { text: string; kind: RunKind }[] = [], re = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push({ text: line.slice(last, m.index), kind: 'base' });
    out.push(m[1] !== undefined ? { text: m[1], kind: 'bold' } : { text: m[2], kind: 'script' });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), kind: 'base' });
  return out.filter(r => r.text);
}
export const linesOf = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/* ---------- the end card ---------- */
/** 2 s after the last highlight comes in (2 highlights: 5.6 s; the source holds 4 s, still) */
export const durationOf = (v: Values) => HL.t0 + Math.max(0, parseBoxes(v.hls).length - 1) * HL.gap + 2;
export const GLOW: Notched = { x0: 995, y0: 65, x1: 1863, y1: 1022, tl: [77, 38], tr: [58, 53], bl: [60.5, 46.5] };
export const GLOW_D = notchD(GLOW, 5);
/** radial glow: alpha of #DE3E8E along the ellipse radius (fitted on the 15.28 s frame, before the phone) */
export const GLOW_FILL = { cx: 1455, cy: 1060, rx: 660, ry: 880, rgb: '222,62,142',
  stops: [[0, 1], [.1, .98], [.2, .93], [.3, .84], [.4, .72], [.5, .6], [.6, .47], [.7, .3], [.8, .16], [.9, .06], [1, 0]] as [number, number][] };
export const PHONE = { x: 1116, y: 95.5, w: 639, h: 1400, r: 100, rim: 12, bezel: 14 };
export const SCREEN = { x: 1142, y: 116, w: 589, h: 1300, r: 78 };
/** outer rim: silver highlight along the top edge (#EAEAEA at 96 – 100), then the body (horizontal gradient) inset 2.5 */
export const RIM_W = 2.5;
export const RIM = [[0, '#ececec'], [18, '#9a9a9c'], [60, '#4a4a4d'], [1400, '#4a4a4d']] as const;              // px from the top
export const BODY = [[0, '#5a5a5d'], [.03, '#3a3a3c'], [.5, '#2a2a2c'], [.97, '#3a3a3c'], [1, '#6a6a6d']] as const;  // fraction of the width
export const BUTTONS = [[1112, 362, 6, 44], [1112, 460, 6, 84], [1112, 586, 6, 84], [1752, 492, 6, 130]] as const;
/** pink light on the phone's top edge */
export const TOP_LIGHT = { cx: 1437, cy: 97, rx: 170, ry: 16 };

/* ---------- motion (t = source − 15.24) ----------
   phone rises 1025 px, cubic-bezier(.1, .6, .3, 1) over 0.56 s from 0.04 (top 784 / 591 / 460 / 367 … at 15.32 …);
   rows fade in (cubic-bezier(.25, .2, .4, 1), 0.6 s) while rising 100 px (cubic-bezier(0, .4, .3, 1), 0.54 s, +0.03)
   and turning pink → white (0.22 s, +0.03; #10060B at 15.52 → grey by 15.72):
   row 1 at 0.23, then 0.12 apart; pink words are typed (60.7 chars/s, a pink pixel caret) from 0.217 after their row,
   the next row starts 0.09 before the typing ends (row 3 at 0.79). Screen: at 2.04 s it dims (black .5, 0.36 s) and
   highlight 1 stays bright with a 6 px pink outline (0.16 s); highlight 2 the same at 3.60 s. Any number of highlights:
   one after another, 1.56 s apart; each goes off as the next comes in, the last stays. */
const PHONE_IN = { t0: .04, d: .56, dy: 1025, ease: cubicBezier(.1, .6, .3, 1) };
export const phoneDy = (t: number) => PHONE_IN.dy * (1 - PHONE_IN.ease(ph(t, PHONE_IN.t0, PHONE_IN.d)));
const FADE = cubicBezier(.25, .2, .4, 1), RISE = cubicBezier(0, .4, .3, 1);
const ROW = { t0: .23, step: .12, d: .6, riseAt: .03, riseD: .54, dy: 100, whiteAt: .03, whiteD: .22, typeAt: .217, cps: 60.7, nextBefore: .09 };
export const HL = { t0: 2.04, gap: 1.56, dim: .5, dimD: .36, inAt: .04, inD: .16, line: 6 };

export const TEXT = { x: 66.2, base0: 125, pitch: 84, size: 76, ls: -3.1 };
export const FONT = `400 ${TEXT.size}px ${FD}`;
export type TRun = { text: string; pink: boolean; x: number; shown: string };
export type TRow = { base: number; a: number; dy: number; color: string; runs: TRun[]; caret: { x: number } | null };

const adv = (s: string) => metrics(s, FONT).w + [...s].length * TEXT.ls;   // letter-spacing after every character

export function endText(t: number, v: Values): TRow[] {
  let t0 = ROW.t0;
  return linesOf(v.text).map((l, i) => {
    const base = TEXT.base0 + i * TEXT.pitch, a = FADE(ph(t, t0, ROW.d)), dy = ROW.dy * (1 - RISE(ph(t, t0 + ROW.riseAt, ROW.riseD)));
    let x = TEXT.x, typeT = t0 + ROW.typeAt, caret: TRow['caret'] = null;
    const runs = parseRuns(l).map(r => {
      const pink = r.kind !== 'base', run: TRun = { text: r.text, pink, x, shown: r.text };
      if (pink) {
        const n = [...r.text].length, k = t < typeT ? 0 : Math.min(n, Math.ceil((t - typeT) * ROW.cps));
        run.shown = [...r.text].slice(0, k).join('');
        if (t >= typeT - .01 && k < n) caret = { x: x + adv(run.shown) };
        typeT += n / ROW.cps;
      }
      x += adv(r.text);
      return run;
    });
    const color = mix(v.accent, '#ffffff', ph(t, t0 + ROW.whiteAt, ROW.whiteD));
    t0 = runs.some(r => r.pink) ? typeT - ROW.nextBefore : t0 + ROW.step;
    return { base, a, dy, color, runs, caret };
  });
}
export const CARET = { w: 13.5, h: 54.4, up: 57 };      // 2 band cells, top 57 above the baseline

/** screenshot drawn full screen width from the top; highlight boxes in page px with their state */
export function screenLayout(t: number, v: Values, size: { w: number; h: number } | null) {
  const k = size ? SCREEN.w / size.w : 1, h = size ? size.h * k : SCREEN.h;
  const bs = parseBoxes(v.hls), at = (i: number) => HL.t0 + i * HL.gap;
  const hl = bs.map((b, i) => {
    if (!size) return null;
    const on = ph(t, at(i) + HL.inAt, HL.inD), off = i < bs.length - 1 ? ph(t, at(i + 1) + HL.inAt, HL.inD) : 0;
    return { x: SCREEN.x + b.x * SCREEN.w, y: SCREEN.y + b.y * h, w: b.w * SCREEN.w, h: b.h * h, a: on * (1 - off) };
  });
  return { k, h, dim: bs.length ? HL.dim * ph(t, HL.t0, HL.dimD) : 0, hl };
}
export const glowStops = (rgb = GLOW_FILL.rgb) => GLOW_FILL.stops.map(([u, a]) => [u, `rgba(${rgb},${a})`] as const);
/** the glow, the phone's top light and the caret texture in the clip's colour set: the source's pinks for Hồng, else
    the set's accent (top light: accent toward white) and the texture recoloured to it */
const TOP_SRC = [[0, '255,235,245', 1], [.35, '255,120,190', .75], [1, '234,60,149', 0]] as const;
const rgbOf = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export function endLook(theme: string) {
  if (!theme || theme === 'hong') return { glow: GLOW_FILL.rgb, top: TOP_SRC.map(([u, c, a]) => [u, `rgba(${c},${a})`] as const), bandTex: ASSET.bandTex };
  const acc = palette(theme).accent, tint = (k: number) => (mix(acc, '#FFFFFF', k).match(/\d+/g) ?? []).join(',');
  return {
    glow: rgbOf(acc).join(','),
    top: [[0, `rgba(${tint(.9)},1)`], [.35, `rgba(${tint(.45)},.75)`], [1, `rgba(${rgbOf(acc).join(',')},0)`]] as const,
    bandTex: recolorUrl({ src: ASSET.bandTex, from: ['#EA3C95', '#EA3C95'], to: [acc, acc] }),
  };
}
