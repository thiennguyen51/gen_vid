/* "Mo Kudos 2025" recap (SUPPORT/kudos.mp4, 1920×1080, 25 fps) — px measured on its frames. Shared by the Design
   (Scene.tsx) and Render (canvas.ts) versions.
   Pieces: flat pink background + soft white wave stripes on the right (plate cropped from the clip), "3 Bands" strip on the
   right edge, footer (momo logo + Kudos badge), text column on the left (Display headline, pink lines, striped chips),
   illustration on the right. */
import { FD, FS } from '../../scenes/_kit/canvas';
import { cubicBezier, ph } from '../../scenes/_kit/anim';
import { recolorUrl } from '../../scenes/_kit/recolor';
import { palette } from '../../scenes/_banner/layout';

export const W = 1920, H = 1080;
export const BG = '#FDEBF4', INK = '#000000', PINK = '#EA3C95';
export const CHIP_A = '#EA3C95', CHIP_B = '#95005F';     // chip face + its "/" stripes
export const ASSET = {
  plate: '/momo/kudos/bg.webp',          // 720×1080 at (1200, 0): the wave stripes (left of it the bg is flat)
  footer: '/momo/kudos/footer.png',      // 430×114 at (95, 908): momo logo + "Kudos" badge (the source's; the footer input defaults to a placeholder)
  bandTex: '/momo/kudos/band-tex.png',   // 27×26 "mo mo" texture cell of the bands (alpha solved from 2 backgrounds)
};
/* BG, PLATE, FOOTER, BANDS are mirrored in scene.module.css (.bg, .plate, .footer, .bands / .cell / .solid / .tex) */
export const PLATE = { x: 1200, y: 0, w: 720, h: 1080 };
export const FOOTER = { x: 95, y: 908, w: 430, h: 114 };
/** bands: 54×947 at (1805, 69), 3 groups of 2×8 cells; solid cells / texture colour #F489B9 */
export const BANDS = { x: 1805, y: 69, cw: 27, ch: 211 / 8, groups: [0, 368, 736], solid: '#F489B9' };
/** the backdrop in the clip's colour set (_banner THEMES): flat background, the plate's waves and the bands' "mo mo"
    texture recoloured (recolor.ts: #FDEBF4 → #FAD8E8 waves → the set's bg → soft; one-colour texture → band), solid
    band cells (band) — the source's own pinks (no recolouring) for the Hồng set; + the accents: pink rows, chips (accent + flash stripes), confetti */
export const PLATE_DARK = '#FAD8E8';
export function kudosLook(theme: string) {
  if (!theme || theme === 'hong') return { bg: BG, solid: BANDS.solid, plate: ASSET.plate, bandTex: ASSET.bandTex, pink: PINK, chipA: CHIP_A, chipB: CHIP_B, confetti: '#DA3A9C' };
  const p = palette(theme), bg = p.bg, solid = p.band;
  return {
    bg, solid, pink: p.accent, chipA: p.accent, chipB: p.flash, confetti: p.accent,
    plate: recolorUrl({ src: ASSET.plate, from: [BG, PLATE_DARK], to: [bg, p.soft] }),
    bandTex: recolorUrl({ src: ASSET.bandTex, from: [BANDS.solid, BANDS.solid], to: [solid, solid] }),
  };
}
export type KudosLook = ReturnType<typeof kudosLook>;
/** text rows in a look: the pink rows (*…*, the list's big title) take its pink */
export const linesIn = (lines: TLine[], look: KudosLook) => look.pink === PINK ? lines : lines.map(l => l.color === PINK ? { ...l, color: look.pink } : l);

/* ---------- fonts ---------- */
export type Fam = 'D' | 'S';
export const fontOf = (fam: Fam, size: number, weight = 400) => `${weight} ${size}px ${fam === 'D' ? FD : FS}`;
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, fam: Fam, size: number, weight = 400) { mctx!.font = fontOf(fam, size, weight); return mctx!.measureText(text).width; }
/** CSS line box with line-height = ascent + descent: the baseline is `asc` below its top */
export function lineBox(fam: Fam, size: number, weight = 400) {
  mctx!.font = fontOf(fam, size, weight);
  const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/* ---------- text column ----------
   x 95 (pen origin) for every line. Measured:
   stat   Display 87.5 px, baselines 216.5 + 105·i                     ("Mo Kudos 2025 / nhìn lại và những …")
   A line in *…* is pink; […] is a chip (Display 0.926·size, white on stripes). */
export const TEXT_X = 95;
export type Group = { fam: Fam; size: number; pitch: number; gap: number; base0: number; color?: string };
export const STAT_HEAD: Group = { fam: 'D', size: 87.5, pitch: 105, gap: 105, base0: 216.5 };

/** chip ("Quý 4", "năm 2025" at 87.5 px): text 81 px on the line's baseline, box 96 tall from base − 73, 15.5 px padding,
    16 px from the words around it, radius 5; stripes period 32 (along x + y), dark 11.5, anchored to the frame */
const CHIP = { size: 81 / 87.5, h: 96 / 87.5, up: 73 / 87.5, pad: 15.5 / 87.5, gap: 16 / 87.5 };
export const CHIP_STRIPES = { period: 32, dark: 11.5, origin: 6, radius: 5 };   // dark where (X + Y − 6) mod 32 < 11.5; radius = .chip (scene.module.css)
export type Chip = { x: number; top: number; w: number; h: number; text: string; textX: number; size: number; phase: number };
export type Run = { x: number; text: string };
export type TLine = { i: number; fam: Fam; size: number; base: number; color: string; runs: Run[]; chips: Chip[] };

const rows = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/** = s.split(/(\[[^\]]*\])/) without a backtracking regex: text, "[…]", text, … ("[" pairs with the first "]" after it) */
function splitChips(s: string): string[] {
  const out: string[] = [];
  let p = 0;
  for (;;) {
    const a = s.indexOf('[', p), b = a < 0 ? -1 : s.indexOf(']', a + 1);
    if (b < 0) break;
    out.push(s.slice(p, a), s.slice(a, b + 1));
    p = b + 1;
  }
  out.push(s.slice(p));
  return out;
}

/** pen of a line being laid out: x advances over runs and chips */
type Pen = { g: Group; base: number; x: number; prevChip: boolean; runs: Run[]; chips: Chip[] };
function putChip(pen: Pen, inner: string) {
  const text = inner.trim();
  if (!text) return;
  const g = pen.g, base = pen.base, gap = g.size * CHIP.gap, cs = g.size * CHIP.size;
  if (pen.runs.length || pen.prevChip) pen.x += gap;
  const x = pen.x;
  const w = measure(text, 'D', cs) + 2 * g.size * CHIP.pad, top = base - g.size * CHIP.up;
  const P = CHIP_STRIPES.period, phase = (((CHIP_STRIPES.origin - x - top) % P) + P) % P;
  pen.chips.push({ x, top, w, h: g.size * CHIP.h, text, textX: x + g.size * CHIP.pad, size: cs, phase });
  pen.x += w; pen.prevChip = true;
}
function putRun(pen: Pen, part: string) {
  const text = part.trim();
  if (!text) return;
  const g = pen.g, gap = g.size * CHIP.gap;
  if (pen.prevChip) pen.x += /^[:;,.!?…)]/.test(text) ? 0 : gap;
  pen.runs.push({ x: pen.x, text });
  pen.x += measure(text, g.fam, g.size); pen.prevChip = false;
}

function lineOf(src: string, i: number, g: Group, base: number): TLine {
  let s = src, color = g.color ?? INK;
  const star = s.match(/^\*(.*)\*$/);
  if (star) { s = star[1].trim(); color = PINK; }
  const pen: Pen = { g, base, x: TEXT_X, prevChip: false, runs: [], chips: [] };
  for (const part of splitChips(s)) {
    const c = part.match(/^\[(.*)\]$/);
    if (c) putChip(pen, c[1]);
    else putRun(pen, part);
  }
  return { i, fam: g.fam, size: g.size, base, color, runs: pen.runs, chips: pen.chips };
}

/** the text column: groups of rows (e.g. title / headline / subline), revealed top to bottom (i) */
export function textLines(groups: [Group, string][]): TLine[] {
  const out: TLine[] = [];
  let base = 0;
  for (const [g, text] of groups) rows(text).forEach((r, j) => {
    const step = j ? g.pitch : g.gap;
    base = out.length ? base + step : g.base0;
    out.push(lineOf(r, out.length, g, base));
  });
  return out;
}

/* ---------- illustration: one box for every still, contained (= .illu in scene.module.css) ---------- */
export const ILLU = { x: 740, y: 60, w: 1180, h: 1020 };

/* ---------- motion ----------
   Pure functions of the scene time t (s), read by both versions. Times measured at 25 fps:
   a new slide is a hard cut (t = 0 is its first frame); every piece pops in one frame after its curve starts, already
   moving (the keys sit half a frame before the cut in the clip).
   text   rows 0.08 s apart, each rises 85 px over 0.46 s, cubic-bezier(.3,.1,0,1), from t = −0.04 + 0.08·i
   chip   opens from its centre (width 0 → 1, cubic-bezier(.3,.2,0,1), 0.46 s) with its row, shown a frame after the row
   illu   rises 133 px, cubic-bezier(.3,.2,0,1), 0.46 s from −0.04 (the "555 MoMoers" still; other stills have their own
          animation in the clip) */
export const FRAME = .04;
const textE = cubicBezier(.3, .1, 0, 1), inE = cubicBezier(.3, .2, 0, 1);
const shown = (t: number, s: number) => t >= s + FRAME - 1e-6;

/* ---------- text column ---------- */
export const rowStart = (i: number) => -.04 + .08 * i;
/** row i: null = not yet, else its offset below the rest position */
export const rowRise = (t: number, i: number) => shown(t, rowStart(i)) ? 85 * (1 - textE(ph(t, rowStart(i), .46))) : null;
/** chip on row i: open 0..1 (0 = hidden) */
export const chipOpen = (t: number, i: number) => t >= rowStart(i) + 2 * FRAME - 1e-6 ? inE(ph(t, rowStart(i) + .01, .46)) : 0;

/* ---------- illustration ---------- */
export const illuRise = (t: number) => shown(t, -.04) ? 133 * (1 - inE(ph(t, -.04, .46))) : null;

/* ---------- bands: cells change every 0.187 s (3 changes per 0.56 s), the 3 groups share a pattern ---------- */
export const bandTick = (t: number) => Math.max(0, Math.floor((t - .01) / (.56 / 3))) + 1;
