/* "Mo Kudos 2025" recap (SUPPORT/kudos.mp4, 1920×1080, 25 fps) — px measured on its frames. Shared by the Design
   (Scene.tsx) and Render (canvas.ts) versions.
   Pieces: flat pink background + soft white wave stripes on the right (plate cropped from the clip), "3 Bands" strip on the
   right edge, footer (momo logo + Kudos badge), text column on the left (Display headline, Sans subline, pink lines,
   striped chips), notched card on the right (photo). */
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
   photo  Display 71 at 204.5 + 85·i · Sans 62.6 at +75, 75 apart
   A line in *…* is pink; […] is a chip (Display 0.926·size, white on stripes). */
export const TEXT_X = 95;
export type Group = { fam: Fam; size: number; pitch: number; gap: number; base0: number; color?: string };
export const PHOTO_HEAD: Group = { fam: 'D', size: 71, pitch: 85, gap: 85, base0: 204.5 };
export const PHOTO_SUB: Group = { fam: 'S', size: 62.6, pitch: 75, gap: 75, base0: 204.5 };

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

/* ---------- card: notched shape, measured on the list / photo slides ----------
   right part from y 61.5, left part (x < 1142) from y 96; right edge 1829.5 above y 343, 1861.5 below; bottom 1017.5,
   lower-left part (x < 1058) ends at 976.5. Corners r 12, the step's outer corner r 20, inner corners r 10.
   D: the left side slides right (exit / return): left edge +D, both steps +k·D (k 0.9: the notches narrow, 182 → 120 px;
   k 1 for the page-flip stretch to the left) · dy: the top edge comes down (the card grows up from the bottom). */
export const CARD = { x0: 960, x1: 1861.5, xr: 1829.5, ys: 343, top: 61, topL: 96, step: 1142, bot: 1018, botL: 977, stepB: 1058 };
export type Pt = [number, number, number];   // x, y, corner radius
export function cardPts(D = 0, dy = 0, k = .9): Pt[] {
  const C = CARD, L = C.x0 + D, S = C.step + k * D, B = C.stepB + k * D;
  const tr = C.top + dy, tl = C.topL + dy;
  if (tr >= C.bot - 1) return [];
  const p: Pt[] = [[S, tr, 20]];
  if (tr < C.ys - 1) p.push([C.xr, tr, 12], [C.xr, C.ys, 10], [C.x1, C.ys, 12]); else p.push([C.x1, tr, 12]);
  p.push([C.x1, C.bot, 12]);
  if (tl < C.botL - 1) p.push([B, C.bot, 12], [B, C.botL, 10], [L, C.botL, 12], [L, tl, 12], [S, tl, 10]);
  else if (tl < C.bot - 1) p.push([B, C.bot, 12], [B, tl, 12], [S, tl, 10]);
  else p.push([S, C.bot, 12]);
  return p;
}
/** rounded polygon (convex and concave corners, radius per corner, clamped to half the edges) as SVG path data */
export function roundPath(P: Pt[], ox = 0, oy = 0) {
  const n = P.length, f = (v: number) => +v.toFixed(2);
  if (n < 3) return '';
  let d = `M${f((P[n - 1][0] + P[0][0]) / 2 + ox)} ${f((P[n - 1][1] + P[0][1]) / 2 + oy)}`;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n];
    const li = Math.hypot(p[0] - a[0], p[1] - a[1]), lo = Math.hypot(b[0] - p[0], b[1] - p[1]);
    if (li < 1e-6 || lo < 1e-6) continue;
    const rr = Math.min(p[2], li / 2, lo / 2);
    const din = [(p[0] - a[0]) / li, (p[1] - a[1]) / li], dout = [(b[0] - p[0]) / lo, (b[1] - p[1]) / lo];
    const sweep = din[0] * dout[1] - din[1] * dout[0] > 0 ? 1 : 0;
    d += ` L${f(p[0] - din[0] * rr + ox)} ${f(p[1] - din[1] * rr + oy)} A${f(rr)} ${f(rr)} 0 0 ${sweep} ${f(p[0] + dout[0] * rr + ox)} ${f(p[1] + dout[1] * rr + oy)}`;
  }
  return d + ' Z';
}

/* the photo box: the card's bounding box (crop of the clip at (960, 60), 902×958), object-fit: cover (= .photo in scene.module.css) */
export const PHOTO = { x: 960, y: 60, w: 902, h: 958 };

/* ---------- motion ----------
   Pure functions of the scene time t (s), read by both versions. Times measured at 25 fps:
   a new slide is a hard cut (t = 0 is its first frame); every piece pops in one frame after its curve starts, already
   moving (the keys sit half a frame before the cut in the clip).
   text   rows 0.08 s apart, each rises 85 px over 0.46 s, cubic-bezier(.3,.1,0,1), from t = −0.04 + 0.08·i
   chip   opens from its centre (width 0 → 1, cubic-bezier(.3,.2,0,1), 0.46 s) with its row, shown a frame after the row
   card   comes back from the right edge: the photo card: cubic-bezier(.2,.1,0,1), 0.68 s from −0.02, its content moving
          0.82× as far   (39.44 s) */
export const FRAME = .04;
const textE = cubicBezier(.3, .1, 0, 1), inE = cubicBezier(.3, .2, 0, 1), photoE = cubicBezier(.2, .1, 0, 1);
const shown = (t: number, s: number) => t >= s + FRAME - 1e-6;

/* ---------- text column ---------- */
export const rowStart = (i: number) => -.04 + .08 * i;
/** row i: null = not yet, else its offset below the rest position */
export const rowRise = (t: number, i: number) => shown(t, rowStart(i)) ? 85 * (1 - textE(ph(t, rowStart(i), .46))) : null;
/** chip on row i: open 0..1 (0 = hidden) */
export const chipOpen = (t: number, i: number) => t >= rowStart(i) + 2 * FRAME - 1e-6 ? inE(ph(t, rowStart(i) + .01, .46)) : 0;

/* ---------- card ---------- */
export const PARK = 689;
/** photo card: back from the edge, cubic-bezier(.2,.1,0,1), 0.68 s from −0.02 (cut at 39.44 s) */
export const photoIn = (t: number) => PARK * (1 - photoE(ph(t, -.02, .68)));
/** what is inside a card coming back lags behind its left edge: 0.82 of the offset (photo measured on its QR box) */
export const CONTENT_K = .82;

/* ---------- bands: cells change every 0.187 s (3 changes per 0.56 s), the 3 groups share a pattern ---------- */
export const bandTick = (t: number) => Math.max(0, Math.floor((t - .01) / (.56 / 3))) + 1;
