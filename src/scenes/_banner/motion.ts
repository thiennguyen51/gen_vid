/* Motion of the MoMo banners, one per clip of new_templates/ (24 fps reads; pure functions of t, shared by the Design and
   Render versions).
   Visual in (0 – 1 s), each clip its own:
     ngang   visual zooms ×1.22 → 1 (0 – 0.27 s, linear), then the card slides 447 px right into place (0.27 – 1 s)
     vuong   the card starts full height, its top edge comes down 45 → 415 (0.27 – 1 s); the visual covers the
             visible card, anchored at its bottom
     doc,    the card top comes down 432 → 720 while the visual zooms ×1.58 → 1 about the card's bottom-right
     finhub  (0 – 0.95 s, cubic-bezier .4 0 .2 1)
     a30     the illustration fades in and slides 90 px left (0.04 – 0.54 s), no card
   Text (pink flash → black on every new piece):
     lines   headline rows spread over 0.83 – 1.83 s, subline rows all at 1.83 s, small rise   (ngang, vuong, doc)
     type    headline rows typed char by char behind a pink caret, 0.83 – 1.87 s; subline at 1.83 s   (finhub)
     words   word by word, 0.18 s apart, from 0.83 s   (a30)
   Chips (all): open from their centre at 2.82 s (0.34 s), lift up-left with a 3D side at +0.58 s and +3.21 s,
   a white glint sweeps across at +4.28 s. Bands: cells change every 0.25 s, 3 s loop. */
import { cubicBezier, eIn, eIO, eOut, lerp, mix, ph } from '../_kit/anim';
import { FLASH, INK, SPECS, runsOf, typedLength, typedRuns, wordsOf, type Fmt, type Line, type Run } from './layout';

/** the source clips are 15 s but still after ~7.4 s (last motion: the chip glint) — cut to 9 s: 1.6 s still at the end */
export const DURATION: Record<Fmt, number> = { ngang: 9, vuong: 9, doc: 9, finhub: 9, a30: 6 };

/* ---------- visual ---------- */
const out25 = (u: number) => 1 - (1 - u) ** 2.5;
const std = cubicBezier(.4, 0, .2, 1);
/** card: shifted dx, top edge at `top` · visual: translate (dx, idy) after scaling ×s about (ax, ay) · a: opacity */
export type VisualIn = { dx: number; top: number; s: number; ax: number; ay: number; idy: number; a: number };

export function visualIn(fmt: Fmt, t: number): VisualIn {
  const b = SPECS[fmt].card.box;
  switch (fmt) {
    case 'ngang': {
      const e = out25(ph(t, .27, .73));
      return { dx: -447 * (1 - e), top: b.y0, s: lerp(1.22, 1, ph(t, 0, .27)), ax: (b.x0 + b.x1) / 2, ay: (b.y0 + b.y1) / 2, idy: 0, a: 1 };
    }
    case 'vuong': {
      // the clip's visual is taller than the card (zoom ×1.33 → 1, then it follows the top edge 160 px); ours is cut to
      // the card, so it covers the visible part of the card, anchored at the card bottom: ×1.5 → 1 as the top comes down
      const top = lerp(45, b.y0, out25(ph(t, .27, .73)));
      return { dx: 0, top, s: (b.y1 - top) / (b.y1 - b.y0), ax: (b.x0 + b.x1) / 2, ay: b.y1, idy: 0, a: 1 };
    }
    case 'a30': {
      const e = eOut(ph(t, .04, .5));
      return { dx: 90 * (1 - e), top: b.y0, s: 1, ax: 0, ay: 0, idy: 0, a: ph(t, .04, .35) };
    }
    default: {
      const e = std(ph(t, 0, .95));
      return { dx: 0, top: lerp(432, b.y0, e), s: lerp(1.58, 1, e), ax: b.x1, ay: b.y1, idy: 0, a: 1 };
    }
  }
}
/** card outline at this moment: shifted dx, the top edge (and the notch just under it) moved to `top` */
export function cardPts(fmt: Fmt, v: VisualIn): [number, number][] | null {
  const C = SPECS[fmt].card;
  if (!C.pts) return null;
  const y0 = C.box.y0, dy = v.top - y0;
  return C.pts.map(([x, y]) => [x + v.dx, y < y0 + 100 ? y + dy : y]);
}

/* ---------- text ---------- */
export type TextMode = 'lines' | 'type' | 'words';
export const TEXT_MODE: Record<Fmt, TextMode> = { ngang: 'lines', vuong: 'lines', doc: 'lines', finhub: 'type', a30: 'words' };
export const TEXT_T0 = .83, SUB_T0 = 1.83, WORD_STEP = .18;

const fade = (t: number, s: number) => ({ a: eOut(ph(t, s, .09)), color: mix(FLASH, INK, ph(t, s + .09, .09)) });

export type Piece = Run & { base: number; size: number; color: string; a: number; dy: number };
/** typing caret: solid bar + a lighter block behind it that flickers (ghost 0..1) */
export type Caret = { x: number; top: number; w: number; h: number; ghost: number };

export function textFrame(fmt: Fmt, lines: Line[], t: number) {
  const mode = TEXT_MODE[fmt], nH = Math.max(1, lines.filter(l => !l.sub).length);
  const pieces: Piece[] = [], carets: Caret[] = [];
  const add = (l: Line, r: Run, f: { a: number; color: string }, dy = 0) => pieces.push({ ...r, base: l.base, size: l.size, color: f.color, a: f.a, dy });

  if (mode === 'words') {
    let j = 0;
    for (const l of lines) for (const w of wordsOf(l)) { const s = TEXT_T0 + WORD_STEP * j++; if (t >= s) add(l, w, fade(t, s)); }
    return { pieces, carets };
  }
  for (const l of lines) {
    if (l.sub || mode === 'lines') {
      const s = l.sub ? SUB_T0 : TEXT_T0 + l.i / nH;
      if (t < s) continue;
      const f = fade(t, s), dy = (1 - eOut(ph(t, s, .2))) * l.size * .2;
      for (const r of runsOf(l)) add(l, r, f, dy);
      continue;
    }
    const slot = 1.04 / nH, s = TEXT_T0 + l.i * slot, n = typedLength(l);     // typed: ~0.5 s a row
    if (t < s) continue;
    const k = Math.min(n, Math.floor((t - s) / (slot - .06) * n)), done = t >= s + slot - .02, tr = typedRuns(l, k);
    for (const r of tr.runs) add(l, r, { a: 1, color: r === tr.last && !done ? FLASH : INK });
    if (!done) carets.push({ x: tr.caret + l.size * .03, top: l.base - l.size * .86, w: l.size * .09, h: l.size * 1.04, ghost: (Math.floor(t * 24) % 3) / 2 });
  }
  return { pieces, carets };
}
export const CARET = '#F0609E', CARET_GHOST = '#F9B4D0';

/* ---------- chips ---------- */
const CHIP_T0 = 2.82, POPS = [[.58, .98], [3.21, 4.06]], GLINT = { at: 4.28, d: .3 };
/** chips start when every piece of text is in (2.82 s in the clips; later for a long word-by-word text) */
export function chipT0(fmt: Fmt, lines: Line[]) {
  if (TEXT_MODE[fmt] !== 'words') return CHIP_T0;
  const n = lines.reduce((s, l) => s + wordsOf(l).length, 0);
  return Math.max(CHIP_T0, TEXT_T0 + WORD_STEP * (n - 1) + .2);
}
/** open: 0..1 width from the centre (a thin line first) · lift: face up-left with the 3D side (as the cover chip) · glint 0..1 */
export function chipMotion(t: number, t0: number, h: number) {
  const open = t < t0 ? 0 : Math.max(.02, eIO(ph(t, t0, .34)));
  let k = 0;
  for (const [a, b] of POPS) if (t > t0 + a && t < t0 + b) k = Math.min(eOut(ph(t, t0 + a, .1)), 1 - eIn(ph(t, t0 + b - .1, .1)));
  const g = ph(t, t0 + GLINT.at, GLINT.d);
  return {
    open,
    lift: k > 0 ? { k, dx: h * .161 * k, dy: h * .133 * k, border: .95 * Math.min(1, k * 2), bw: h * .035 } : null,
    glint: g > 0 && g < 1 ? g : null,
  };
}
/** glint: a white "/" band across the face (w × h), centre moving left → right; polygon in face coordinates */
export function glintPts(w: number, h: number, g: number): [number, number][] {
  const c = lerp(-.6 * h, w + .6 * h, g), bw = .3 * h;
  return [[c - bw / 2 + h / 2, 0], [c + bw / 2 + h / 2, 0], [c + bw / 2 - h / 2, h], [c - bw / 2 - h / 2, h]];
}

/* ---------- band cells: which are solid, changing every 0.25 s, 12 states (seeded — same in both versions) ---------- */
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
export const bandTick = (t: number) => Math.floor(t / .25) % 12;
export const bandSolid = (tick: number, g: number, cell: number) => hash(tick * 7919 + g * 131 + cell * 17 + 3) < .32;
