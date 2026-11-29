/* Question-intro card ("Bạn có biết …?", techday ad 42 / 43, 1200×1200, 25 fps, 0 – 3.08 s) — layout + motion, shared
   by Scene.tsx and canvas.ts. Read on frame bursts:
     card   light pink, notched for the campaign logo (top-left) and the momo logo (bottom-left), a step on the right
            edge at y 328; it opens vertically from a band at the centre: height ×.41 (f0) → 1 by .36 s (cubic out)
     chip   "Bạn có biết" typed ~2.2 letters a frame from 0 s, the striped box growing with the text
     rows   rows 1 – 3 start at .25 / .335 / .42 s (row 2 not yet there at .32, row 3 pink at .48): rise 120 px (.44 s,
            bezier .2 .2 0 1 — offsets 19 / 38 / 80 px at .48 s), pink #EB3A91 → ink (+.01, .25 s); a word in _…_ is
            Momo Signature, pink, written left → right (linear, .7 s) from .04 s before its row
     out    2.84 – 3.08 s the card shrinks ×1 → .97 about the frame centre, then the ad cuts to its first KV slide
   The text sits in its final place, clipped by the card while it opens.
   The Design version's copies of IN (bg, box, camp, logo, chip height, script) are in scene.module.css — change both. */
import type { CSSProperties } from 'react';
import { EASE, cubicBezier, lerp, mix, ph } from '../../scenes/_kit/anim';
import { FD, FS } from '../../scenes/_kit/canvas';
import { palette, roundPoly } from '../../scenes/_banner/layout';
import { recolorUrl } from '../../scenes/_kit/recolor';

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

/* ---------- the card ---------- */
export type Pt = [number, number];
/** chip stripes (the perfseq card chip's): period / dark band / phase / radius from the chip height */
export const CHIP = { base: '#D2163D', stripe: '#9E000E', st: (h: number) => ({ period: h * .311, dark: h * .117, phase: h * .1, radius: h * .055 }) };

export const IN = {
  W: 1200, H: 1200, DUR: 3.08, bg: '#FDEBF4', cy: 599,
  pts: [[359, 47], [1125, 47], [1125, 328], [1151, 328], [1151, 1151], [186, 1151], [186, 1022], [46, 1022], [46, 178], [359, 178]] as Pt[],
  r: 12, box: { x: 46, y: 47, w: 1105, h: 1104 },
  camp: { x: 47, y: 47, w: 312, h: 132 },             // campaign logo in the top-left notch
  logo: { x: 49, y: 1055, w: 104, h: 97 },
  // Display 74 (row widths), chip box 157..599 × 407..500
  text: { x: 157, f: 'D' as Fam, size: 74, w: 400, base: [480.5, 597, 696, 792], chip: { up: .993, h: 1.257, pad: .2 } },
  script: { size: 84, color: '#EB3A98' },
  chip: { base: '#DE3F92', stripe: '#BE0F76' },
};
export const FLASH = '#EB3A91';
const SCRIPT_FONT = "'Momo Signature', cursive";
export const scriptFont = (size: number) => `400 ${size}px ${SCRIPT_FONT}`;
let mc: CanvasRenderingContext2D | null = null;
const measureScript = (s: string, size: number) => { mc ??= document.createElement('canvas').getContext('2d')!; mc.font = scriptFont(size); return mc.measureText(s).width; };

/** CSS line box of the script font: ascent above the baseline, height */
export function scriptBox(size: number) { mc ??= document.createElement('canvas').getContext('2d')!; mc.font = scriptFont(size); const m = mc.measureText('Hg'); return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent }; }

export const openS = (t: number) => lerp(.41, 1, EASE.out.fn(ph(t, 0, .36)));
export const exitS = (t: number) => lerp(1, .97, EASE.inOut.fn(ph(t, 2.84, .24)));
/** card outline opened ×s vertically about IN.cy */
export const introPath = (s: number) => roundPoly(IN.pts.map(([x, y]) => [x, IN.cy + (y - IN.cy) * s] as Pt), IN.r);

export type Seg = { x: number; w: number; text: string; kind: 'plain' | 'chip' | 'script' };
export type IRow = { i: number; base: number; segs: Seg[] };
/** kind of the k-th piece of a row split at its markers: odd pieces are marked (_…_ script, "…" chip) */
function kindOf(k: number, s: string): Seg['kind'] {
  if (k % 2 === 0) return 'plain';
  return s.startsWith('_') ? 'script' : 'chip';
}
/** width of a segment: the script word in its font, else Display (a chip with its padding pad on both sides) */
function segWidth(kind: Seg['kind'], text: string, pad: number) {
  const T = IN.text;
  if (kind === 'script') return measureScript(text, IN.script.size);
  return measureW(text, T.f, T.size, T.w) + (kind === 'chip' ? pad * 2 : 0);
}
/** the segments of a row (x not placed yet) */
function rowSegs(line: string, pad: number): Seg[] {
  const segs: Seg[] = [];
  for (const [k, p] of line.split(/(["“”][^"“”]*["“”]|_[^_]*_)/).entries()) {
    const s = p.trim();
    if (!s) continue;
    const kind = kindOf(k, s), text = kind === 'plain' ? s : s.slice(1, -1).trim();
    segs.push({ x: 0, w: segWidth(kind, text, pad), text, kind });
  }
  return segs;
}
/** rows: "…" = chip (row 0 is typed), _…_ = script word */
export function introRows(headline: string): IRow[] {
  const T = IN.text, sp = measureW(' ', T.f, T.size, T.w), pad = T.chip.pad * T.size;
  return headline.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 4).map((line, i) => {
    const segs = rowSegs(line, pad);
    let x = T.x;
    for (const s of segs) { s.x = x; x += s.w + sp; }
    return { i, base: T.base[i] ?? T.base[T.base.length - 1] + 97 * (i - T.base.length + 1), segs };
  });
}
export const rowStart = (i: number) => i ? .25 + .085 * (i - 1) : .02;
const riseE = cubicBezier(.2, .2, 0, 1);
/** rows below the chip rise into place */
export const rowDy = (t: number, i: number) => i ? 120 * (1 - riseE(ph(t, rowStart(i), .44))) : 0;
/** typed letters of a chip on row 0 (2.2 a frame at 25 fps) */
export const typedN = (t: number, n: number) => Math.min(n, Math.max(0, Math.floor((t - rowStart(0)) * 55) + 1));
export const rowColor = (t: number, i: number, ink: string, flash = FLASH) => t < rowStart(i) ? null : mix(flash, ink, ph(t, rowStart(i) + .01, .25));
/** script word written left → right: 0..1 of its width */
export const scriptK = (t: number, i: number) => ph(t, rowStart(i) - .04, .7);
export const chipW = (text: string) => measureW(text, IN.text.f, IN.text.size, IN.text.w) + IN.text.chip.pad * IN.text.size * 2;

/* ---------- colours in the clip's colour set (the chip: SET in config.ts, fromSet) ---------- */
/** the default card gradient (a picked `fill` is used as it is), with its source colours */
export const IN_FILL = '/momo/perfseq/card_pink.png';
/** ground, pink flash, handwritten word (+ the default card gradient recoloured): the source's own colours for the Hồng
    set, palette roles for the others */
export function introLook(theme?: string) {
  if (!theme || theme === 'hong') return { bg: IN.bg, flash: FLASH, script: IN.script.color, fill: IN_FILL };
  const p = palette(theme);
  return { bg: p.bg, flash: p.accent, script: p.accent, fill: recolorUrl({ src: IN_FILL, from: ['#F8C9DE', '#F387B7'], to: [p.wave, p.band] }) };
}
