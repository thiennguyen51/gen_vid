/* MoMo performance ads ("techday" set, 6 s): the newer revision of the _banner system, one layout in 4 frames —
   vuong 1200×1200 (ad 35 = 760346636836316), doc 1080×1920 (07), ngang 1920×1080 (74), n628 1200×628 (52) —
   scenes perf-vuong / perf-doc / perf-ngang / perf-ngang-628, each with its own copy of this file. This one: doc.
   The 900 / 1080 / 1440 / 1800 squares are the same design scaled (59, 62, 77 overlay ad 35's grid within a few px).
   Numbers measured on the settled frames (t ≈ 5.9 s). Pieces: background (waves / dark / red / tet), logo row
   top-left (MoMo + optional partner; without it the text starts at the top and the MoMo logo is the badge picture,
   as 01 / 37 / 53 / 73 / 52), headline (Display) + subline (Sans) with "…" chips and **bold** spans, optional CTA
   button, KV card (notched; its top edge sits under the text in vuong / doc, its left edge is the moving one in ngang /
   n628), service badge in the card's bottom-left notch, "momo" bands on the card's right edge.
   Shared by Design (Scene.tsx) and Render (canvas.ts): the measured spec, layout, motion, the model of a frame
   (layout of the values, state at t) and small paint specs. */
import { EASE, cubicBezier, eIn, eOut, lerp, mix, ph } from '../../scenes/_kit/anim';
import { palette } from '../../scenes/_banner/layout';
import { FD, FS } from '../../scenes/_kit/canvas';
import { roundPoly } from '../../scenes/_banner/layout';
import type { Values } from './config';

export type Pt = [number, number];
export type Style = 'waves' | 'dark' | 'red' | 'tet';
export const styleOf = (s: string): Style => (['dark', 'red', 'tet'].includes(s.trim()) ? s.trim() : 'waves') as Style;

export type Spec = {
  W: number; H: number;
  /** MoMo logo (top-left, or bottom-left for n628); partner logo after it, same centre line, ≤ h tall */
  logo: { x: number; y: number; h: number; gap: number; maxW: number };
  /** text column: x (default; config textX overrides), right = the edge rows may not cross (a longer row shrinks its
      block; the sizes in the config are maxima); first baseline `base0` px below the logo row's bottom, or at `base0None`
      without a logo (it does not move with the text size: ads 35 / 22 at 46 / 70 px both sit 84 px under the logo,
      37 / 53 without logo both at 145); line pitch lh × size, + chipGap px after a row with a chip; margins between
      blocks (CSS-like line boxes) */
  text: { x: number; right: number; base0: number; base0None: number; lh: number; subLh: number; subGap: number; ctaGap: number; chipGap: number };
  /** "…" chip: box top up·size + upC above the baseline, h·size + hC tall, text padding pad·size, extra gap·size
      beside it (on top of a space) */
  chip: { up: number; upC: number; h: number; hC: number; pad: number; gap: number };
  /** CTA button: text size, face height, side (3D) depth at rest */
  cta: { size: number; h: number; pad: number; lift: number };
  /** card: box, which edge follows the text ('top': y0 = text bottom + gap; 'left': fixed x0), raised edge position,
      top-left notch (w, h), corner radius; visual: scale ×k about anchor when raised, room for the pop-out above */
  card: { x0: number; y0: number; x1: number; y1: number; edge: 'top' | 'left'; raised: number; notch: Pt; r: number;
    gapText: number; gapCta: number; anchor: Pt; k: number; room: number;
    /** top-right notch (w, h below the top edge) for the bands; bottom-left notch when there is no badge */
    tr?: Pt; bl?: Pt;
    /** the box does not follow the text (dark: a frame-sized card behind everything) */
    fixed?: boolean };
  /** service badge (white pill, theme border) at bottom-left; the card's bottom-left notch is cut around it */
  badge: { x: number; y: number; h: number; border: number; icon: { x: number; y: number; w: number; h: number }; textX: number; size: number; base: [number, number]; padR: number; notchR: number; notchT: number };
  bands: { x: number; w: number; groups: Pt[]; rows: number };
  /** background stripes: centre y = y0 + period·k + amp·sin(2π(x − x0)/len), thickness th; alpha ramp along x (a, b, pow) */
  waves: { y0: number; period: number; amp: number; len: number; x0: number; th: number; a: number; b: number; pow: number };
  /** timings read per frame (separate renders, see motion below): first row start, extra delay of the subline block, chip
      open / flash after a row starts, rise (px, s, bezier), chip lift after text0, card edge: starts raised?, way back;
      CTA: after the last row starts, presses after it appears (hold, depth) */
  motion: {
    text0: number; subDelay: number; open: number; flash: number; rise: { px: number; d: number; ease: readonly number[] }; lift: number;
    startRaised: boolean; back: { t0: number; d: number; ease: readonly number[] };
    /** card at rest from t = 0 (the measured dark layout, see darkSpec) */
    rest?: boolean;
    cta: { delay: number; press: number[]; hold: number; depth: number };
  };
  /** style 'dark' where it was measured (doc: ads 08 / 09 / 11 / 12): a frame-sized card behind the logo row, the text
      and the KV — fill ramping from black to pink at the bottom, white border; the KV sits kvGap under the text and
      slides in (kvIn px, d, bezier) while the rows come in (no pink flash, the first `accent` rows in the theme pink).
      Formats without it draw the dark style on their light layout. */
  dark?: {
    logo: Spec['logo']; text: Partial<Spec['text']>; bands: Spec['bands'];
    card: { x0: number; y0: number; x1: number; y1: number; notch: Pt; bl: Pt; r: number; border: number };
    kvGap: number; kvIn: { px: number; d: number; ease: readonly number[] }; text0: number; subDelay: number;
  };
};

/* doc: ad 07 (1358033572728066, 1080×1920, 25 fps). Content sits in the middle (story safe area); the card has a notch
   top-left, one top-right for the bands (the third band group is hidden under the card) and a small one bottom-left. */
const DOC: Spec = {
  W: 1080, H: 1920,
  logo: { x: 62, y: 170, h: 81, gap: 32, maxW: 560 },                          // logo 87×81
  text: { x: 71, right: 850, base0: 86, base0None: 256, lh: 1.217, subLh: 1.217, subGap: 19.5, ctaGap: 20, chipGap: 1 },
  chip: { up: .77, upC: 16, h: 1, hC: 16.7, pad: .2, gap: 0 },                  // "ePass" at 49.3: 276..419 × 284..349 (base 338)
  cta: { size: 34, h: 60, pad: 9.4, lift: 7 },
  card: { x0: 62, y0: 619, x1: 901, y1: 1519, edge: 'top', raised: 291, notch: [108, 35], r: 9,
    gapText: 46, gapCta: 55, anchor: [480, 2400], k: .15, room: 49, tr: [68, 311], bl: [56, 59] },
  badge: { x: 62, y: 1433, h: 86, border: 3, icon: { x: 72, y: 1440, w: 66, h: 73 }, textX: 150, size: 26.5, base: [1473, 1503.5], padR: 12, notchR: 20, notchT: 22 },
  bands: { x: 862, w: 40, groups: [[172, 297], [629, 297]], rows: 16 },
  waves: { y0: 34, period: 36.4, amp: 16, len: 510, x0: 492, th: 21, a: 300, b: 1075, pow: 1.7 },
  dark: {                                                                       // ads 08 / 09 / 11 / 12 (all four share it)
    logo: { x: 131, y: 354, h: 91, gap: 24, maxW: 560 },                        // logo 131..229 × 354..444, partner from 253
    text: { x: 132, base0: 104, base0None: 458 },                               // ad 11: rows at 68 px, first base 548
    // outline at the border's centre: outer edge 56..1028 × 40..1875, top-left notch to x 150 / y 140, bottom-left
    // notch to x 210 / y 1776; border 6 px white 36 %
    card: { x0: 59, y0: 43, x1: 1025, y1: 1872, notch: [94, 100], bl: [154, 99], r: 14, border: 6 },
    bands: { x: 971, w: 56, groups: [[43, 451], [734, 451], [1420, 453]], rows: 16 },
    // KV 69 px under the last baseline (ad 11: sub base 771, phone top 840); it rises from below at t = 0
    // (12: 283 px in 0.28 s, 09: 450 px in 0.48 s; 11's phone drops 156 px instead)
    kvGap: 59, kvIn: { px: 330, d: .4, ease: [.1, .3, .1, 1] },
    text0: -.08, subDelay: .04,                                                  // row 1 is already rising at f0
  },
  motion: {                                                                     // ad 07 @25 fps (rows rise 90 px, like ad 22)
    text0: 1.02, subDelay: -.08, open: .04, flash: .03, rise: { px: 90, d: .52, ease: [.2, .2, 0, 1.1] }, lift: 2.03,
    startRaised: false, back: { t0: .8, d: .48, ease: [.8, 0, .2, 1] },
    cta: { delay: .5, press: [2.12, 2.36], hold: .08, depth: 3 },
  },
};

/* ---------- colours ---------- */
export const INK = '#000000', FLASH = '#EB3A91', BAND_SOLID = '#F58CBC', BADGE_INK = '#202020';   // BAND_SOLID: CSS twin .bandSolid (scene.module.css)
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
function hsl(c: string) {
  const [r, g, b] = hex(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = hue6(r, g, b, mx, d);
  return [h * 60, s, l];
}
/** hue in sixths of the circle (0..6) of an RGB colour with max channel mx and chroma d > 0 */
function hue6(r: number, g: number, b: number, mx: number, d: number) {
  if (mx === r) return ((g - b) / d + 6) % 6;
  return mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
}
const hslCss = (h: number, s: number, l: number) => `hsl(${h.toFixed(1)} ${(Math.min(1, s) * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;
/** chip stripes: deeper, more saturated shade of the chip (#D51B40 → #9E000E measured on ad 35) */
const deeper = (c: string, k = .66) => { const [h, s, l] = hsl(c); return hslCss(h + 6, s * 1.3, l * k); };
export const themeOf = (chip: string, bg: string, wave: string, cta: string, style: Style) => ({
  chip, stripe: deeper(chip), bg, wave, cta, ctaSide: mix(cta, '#000000', .06), ctaSideStripe: mix(cta, '#ffffff', .38),
  ink: style === 'dark' ? '#ffffff' : INK, style,
});
export type Theme = ReturnType<typeof themeOf>;
/** dark card fill, top → bottom of the card (sampled on ad 11 at x 120: black until ~60 %, then pink; CSS twin .darkFill
    in scene.module.css) */
export const DARK_FILL: [number, string][] = [[0, '#090B06'], [.58, '#0E0C08'], [.61, '#171010'], [.698, '#26131A'], [.741, '#3A1726'],
  [.785, '#4B1C31'], [.828, '#62213F'], [.872, '#78284D'], [.915, '#8F2E5D'], [1, '#B13672']];
export const DARK_BORDER = 'rgba(255,255,255,0.36)';                  // CSS twin: .darkBorder path (scene.module.css)

/* ---------- fonts ---------- */
export const fontCss = (fam: 'D' | 'S', size: number, w = 400) => `${w} ${size}px ${fam === 'D' ? FD : FS}`;
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, fam: 'D' | 'S', size: number, w = 400) { mctx!.font = fontCss(fam, size, w); return mctx!.measureText(text).width; }
/** CSS line box of the font (line-height = ascent + descent): ascent, height */
export function lineBox(fam: 'D' | 'S', size: number) { mctx!.font = fontCss(fam, size); const m = mctx!.measureText('Hg'); return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent }; }
/** line box with line-height lh (font ascent 1.03, descent .28 of the size): baseline → box top / bottom */
const boxUp = (lh: number) => 1.03 - (1.31 - lh) / 2, boxDown = (lh: number) => .28 - (1.31 - lh) / 2;

/* ---------- text rows ---------- */
export type Chip = { x: number; top: number; w: number; h: number; text: string; textX: number };
/** a row: text before the chip, the chip, the tail after it; w = font weight of the plain runs (chips: Display 400) */
export type Line = { i: number; base: number; size: number; fam: 'D' | 'S'; w: number; x: number; text: string; chip?: Chip; tail?: { x: number; text: string }; sub: boolean };

const isQuote = (c: string) => c === '"' || c === '“' || c === '”';
const EOL = /[\n\r\u2028\u2029]/;
/** a row cut at its first pair of quote marks: [whole, before, inside, after] — what
    /^(.*?)["“”]([^"“”]*)["“”](.*)$/ matches (before / after hold no line terminator), without its backtracking */
function quoted(l: string): [string, string, string, string] | null {
  const q: number[] = [];
  for (let k = 0; k < l.length; k++) if (isQuote(l[k])) q.push(k);
  for (let n = 0; n + 1 < q.length; n++) {
    const i = q[n], j = q[n + 1];
    if (EOL.test(l.slice(0, i))) return null;
    if (!EOL.test(l.slice(j + 1))) return [l, l.slice(0, i), l.slice(i + 1, j), l.slice(j + 1)];
  }
  return null;
}
const PUNCT = /^[:;,.!?…)*]/;
const rows = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);
const plain = (l: string) => l.replace(/["“”]/g, '');
/* **bold** spans inside a row: segments of a text with their weight (the row's weight outside the markers) */
export type Seg = { text: string; w: number };
export const segsOf = (text: string, w: number): Seg[] => text.split('**').map((t, i) => ({ text: t, w: i % 2 ? 700 : w })).filter(g => g.text);
const strip = (t: string) => t.replace(/\*\*/g, '');
const mw = (text: string, fam: 'D' | 'S', size: number, w: number) => segsOf(text, w).reduce((a, g) => a + measure(g.text, fam, size, g.w), 0);
/** space between a chip and the tail after it: a hair before punctuation, else a word gap */
const tailGap = (after: string, size: number, gap: number) => PUNCT.test(strip(after)) ? size * .04 : gap;
function rowWidth(CHIP: Spec['chip'], l: string, fam: 'D' | 'S', size: number, wt: number) {
  const m = quoted(l);
  if (!m || !m[2].trim()) return mw(plain(l), fam, size, wt);
  const before = m[1].trim(), after = plain(m[3]).trim(), gap = measure(' ', fam, size, wt) + size * CHIP.gap;
  return (before ? mw(before, fam, size, wt) + gap : 0) + measure(strip(m[2].trim()), 'D', size) + size * CHIP.pad * 2 + (after ? tailGap(after, size, gap) + mw(after, fam, size, wt) : 0);
}
const fit = (C: Spec['chip'], ls: string[], fam: 'D' | 'S', wt: number, max: number, width: number) =>
  Math.min(max, ...ls.map(l => { const w = rowWidth(C, l, fam, 100, wt); return w > 0 ? width * 100 / w : max; }));
type RowAt = { i: number; x: number; base: number; size: number; fam: 'D' | 'S'; wt: number; sub: boolean };
function lineOf(CHIP: Spec['chip'], l: string, { i, x, base, size, fam, wt, sub }: RowAt): Line {
  const m = quoted(l);
  if (!m || !m[2].trim()) return { i, base, size, fam, w: wt, x, text: plain(l), sub };
  const before = m[1].trim(), after = plain(m[3]).trim(), gap = measure(' ', fam, size, wt) + size * CHIP.gap, text = strip(m[2].trim());
  const cx = before ? x + mw(before, fam, size, wt) + gap : x, w = measure(text, 'D', size) + size * CHIP.pad * 2;
  return {
    i, base, size, fam, w: wt, x, text: before, sub,
    chip: { x: cx, top: base - size * CHIP.up - CHIP.upC, w, h: size * CHIP.h + CHIP.hC, text, textX: cx + size * CHIP.pad },
    ...(after ? { tail: { x: cx + w + tailGap(after, size, gap), text: after } } : {}),
  };
}
/** the plain runs of a row (text before the chip, tail) cut at the **bold** markers, each at its own x, with its weight */
export function textRuns(l: Line) {
  const out: { x: number; text: string; fam: 'D' | 'S'; w: number }[] = [];
  const add = (x0: number, t: string) => { let x = x0; for (const g of segsOf(t, l.w)) { out.push({ x, text: g.text, fam: l.fam, w: g.w }); x += measure(g.text, l.fam, l.size, g.w); } };
  if (l.text) add(l.x, l.text);
  if (l.tail) add(l.tail.x, l.tail.text);
  return out;
}
export const num = (s: string, d: number) => { const n = parseFloat(s); return isFinite(n) && n > 0 ? n : d; };

export type TextIn = { headline: string; sub: string; cta: string; textX: string; headSize: string; subSize: string; subWeight: string };
export type CtaBox = { x: number; y: number; w: number; h: number; size: number; text: string; textX: number; base: number };
export type TextLayout = { lines: Line[]; cta: CtaBox | null; bottom: number; hs: number; ss: number };

/** baseline → top of the first line box: the headline's (head = its row count, size hs), else the subline's, else the CTA size */
function firstUp(S: Spec, head: number, hs: number, sub: number, ss: number) {
  if (head) return boxUp(S.text.lh) * hs;
  return sub ? boxUp(S.text.subLh) * ss : S.cta.size;
}
/** headline + subline rows (i = reveal order) and the CTA under them, stacked from `top` (first line box top) */
export function textLayout(S: Spec, v: TextIn, base0: number): TextLayout {
  const T = S.text, x = num(v.textX, T.x), H = rows(v.headline), Sb = rows(v.sub);
  const sw = Math.round(num(v.subWeight, 400));
  const width = T.right - x;
  const hs = H.length ? fit(S.chip, H, 'D', 400, num(v.headSize, 70), width) : 0, ss = Sb.length ? fit(S.chip, Sb, 'S', sw, num(v.subSize, 30.5), width) : 0;
  const top = base0 - firstUp(S, H.length, hs, Sb.length, ss);                                   // first line box top
  const lines: Line[] = [];
  let y = top, bottom = top;                                       // y: top of the next line box
  let extra = 0;                                                    // chipGap after each chip row
  H.forEach((l, j) => {
    const b = y + boxUp(T.lh) * hs + j * T.lh * hs + extra, ln = lineOf(S.chip, l, { i: lines.length, x, base: b, size: hs, fam: 'D', wt: 400, sub: false });
    lines.push(ln); bottom = b + boxDown(T.lh) * hs; if (ln.chip) extra += T.chipGap;
  });
  if (H.length) y = bottom + T.subGap;
  Sb.forEach((l, j) => { const b = y + boxUp(T.subLh) * ss + j * T.subLh * ss; lines.push(lineOf(S.chip, l, { i: lines.length, x, base: b, size: ss, fam: 'S', wt: sw, sub: true })); bottom = b + boxDown(T.subLh) * ss; });
  let cta: CtaBox | null = null;
  const ct = v.cta.trim();
  if (ct) {
    const C = S.cta, y0 = lines.length ? bottom + T.ctaGap : top, w = measure(ct, 'D', C.size) + C.pad * 2;
    cta = { x, y: y0, w, h: C.h, size: C.size, text: ct, textX: x + C.pad, base: y0 + C.h / 2 + C.size * .41 };
    bottom = y0 + C.h + C.lift;
  }
  return { lines, cta, bottom, hs, ss };
}

/* ---------- logo row ---------- */
export type Rect = { x: number; y: number; w: number; h: number };
const sized = (sz: { w: number; h: number }, h: number, maxW: number) => { let w = sz.w * h / sz.h; if (w > maxW) { h *= maxW / w; w = maxW; } return { w, h }; };
/** MoMo logo then the partner logo, on the logo's centre line; null when the image is missing */
export function logoRects(S: Spec, logo: { w: number; h: number } | null, partner: { w: number; h: number } | null) {
  const L = S.logo, a = logo ? sized(logo, L.h, L.maxW) : null;
  const lr: Rect | null = a ? { x: L.x, y: L.y + (L.h - a.h) / 2, ...a } : null;
  const px = lr ? lr.x + lr.w + L.gap : L.x, b = partner ? sized(partner, L.h, L.maxW) : null;
  const pr: Rect | null = b ? { x: px, y: L.y + (L.h - b.h) / 2, ...b } : null;
  return { logo: lr, partner: pr, bottom: lr || pr ? L.y + L.h : null };
}

/* ---------- badge ---------- */
export type Badge = { box: Rect; icon: Rect | null; lines: { text: string; x: number; base: number }[]; size: number; image: boolean };
/** text + icon → white pill drawn here; icon only → the picture is the badge (fixed height); nothing → no badge */
export function badgeLayout(S: Spec, text: string, icon: { w: number; h: number } | null): Badge | null {
  const B = S.badge, ls = rows(text).slice(0, 2);
  if (!ls.length) {
    if (!icon) return null;
    const w = icon.w * B.h / icon.h;
    return { box: { x: B.x, y: B.y, w, h: B.h }, icon: { x: B.x, y: B.y, w, h: B.h }, lines: [], size: B.size, image: true };
  }
  const tw = Math.max(...ls.map(l => measure(l, 'S', B.size, 500)));
  let ic: Rect | null = null;
  if (icon) { const I = B.icon, k = Math.min(I.w / icon.w, I.h / icon.h), w = icon.w * k, h = icon.h * k; ic = { x: I.x + (I.w - w) / 2, y: I.y + (I.h - h) / 2, w, h }; }
  const tx = icon ? B.textX : B.x + (B.textX - B.icon.x);
  const one = ls.length === 1 ? [(B.base[0] + B.base[1]) / 2] : B.base;
  return { box: { x: B.x, y: B.y, w: tx + tw + B.padR - B.x, h: B.h }, icon: ic, lines: ls.map((l, j) => ({ text: l, x: tx, base: one[j] })), size: B.size, image: false };
}

/* ---------- card ---------- */
/** final card box: its free edge after the text (vuong / doc) or fixed (ngang) */
export function cardBox(S: Spec, tl: TextLayout) {
  const C = S.card;
  if (C.edge === 'left' || C.fixed) return { x0: C.x0, y0: C.y0, x1: C.x1, y1: C.y1 };
  const gap = tl.cta ? C.gapCta : C.gapText, y0 = tl.lines.length || tl.cta ? Math.round(tl.bottom + gap) : C.y0;
  return { x0: C.x0, y0, x1: C.x1, y1: C.y1 };
}
/** outline: top-left notch, bottom-left notch around the badge (if any); `edge` = current top (or left) */
export function cardPts(S: Spec, b: { x0: number; y0: number; x1: number; y1: number }, edge: number, badge: Badge | null): Pt[] {
  const C = S.card, [nw, nh] = C.notch, B = S.badge;
  const x0 = C.edge === 'left' ? edge : b.x0, y0 = C.edge === 'top' ? edge : b.y0;
  const P: Pt[] = [[x0 + nw, y0]];
  if (C.tr) P.push([b.x1 - C.tr[0], y0], [b.x1 - C.tr[0], y0 + C.tr[1]], [b.x1, y0 + C.tr[1]]);
  else P.push([b.x1, y0]);
  P.push([b.x1, b.y1]);
  if (badge && C.edge === 'top') {
    const nx = badge.box.x + badge.box.w + B.notchR, ny = badge.box.y - B.notchT;
    P.push([nx, b.y1], [nx, ny], [x0, ny]);
  } else if (C.bl) P.push([x0 + C.bl[0], b.y1], [x0 + C.bl[0], b.y1 - C.bl[1]], [x0, b.y1 - C.bl[1]]);
  else P.push([x0, b.y1]);
  P.push([x0, y0 + nh], [x0 + nw, y0 + nh]);
  return P;
}
export const cardD = (S: Spec, P: Pt[]) => roundPoly(P, S.card.r);

/* ---------- bands: 2 columns × rows of texture / solid cells per group ---------- */
export const BAND_TEX = { x: 27, w: 27, h: 26 };          // one texture cell of /momo/bands.png
export function bandCells(S: Spec) {
  const B = S.bands, cw = B.w / 2;
  return B.groups.map(([y, h]) => ({ y, ch: h / B.rows, n: B.rows * 2, cw }));
}

/* ---------- background waves: stripes over the whole frame, alpha ramp along x ---------- */
export function wavesD(S: Spec) {
  const V = S.waves, f = (v: number) => +v.toFixed(1), k0 = Math.floor((-V.amp - V.th - V.y0) / V.period), k1 = Math.ceil((S.H + V.amp + V.th - V.y0) / V.period);
  const xs: number[] = []; for (let x = V.a - 12; x < S.W + 12; x += 12) xs.push(x);
  const c = (x: number, k: number) => V.y0 + V.period * k + V.amp * Math.sin(2 * Math.PI * (x - V.x0) / V.len);
  let d = '';
  for (let k = k0; k <= k1; k++) {
    d += xs.map((x, i) => `${i ? 'L' : 'M'}${f(x)} ${f(c(x, k) - V.th / 2)}`).join(' ');
    d += ' ' + xs.slice().reverse().map(x => `L${f(x)} ${f(c(x, k) + V.th / 2)}`).join(' ') + ' Z ';
  }
  return d;
}
/** alpha stops of the ramp ((x − a)/(b − a))^pow, as [offset 0..1 along a → b, alpha] */
export const waveStops = (S: Spec) => Array.from({ length: 9 }, (_, i) => [i / 8, Math.pow(i / 8, S.waves.pow)] as [number, number]);

/* ---------- motion (6 s). Pure functions of the time t. The building blocks are the same in every frame of the ads;
   their timings were read per frame on the default ads (35 vuong @25 fps, 07 doc @25 fps, 74 ngang @24 fps) and
   live in Spec.motion (above):
     card   vuong / doc: starts at rest, its top edge rises to `raised` (0.02 – 0.48 s, cubic-bezier(.1,1,.5,1)), holds,
            comes back down (`back`); ngang: starts raised, its left edge comes back. The KV scales ×(1 + k·p) about
            the anchor (p = how far the edge is raised). Text is painted under the card: rows come out from behind it.
     text   row i starts at text0 + 0.08·i (sublines + subDelay): rises `rise` px (eased), pink flash #EB3A91 → ink
            (linear 0.25 s from + flash). A chip opens from its centre (+ open, 0.46 s, cubic-bezier(.1,.8,.3,1)) while
            its word slides in from 1·size to the right (+0.08 s, 0.26 s); it rides with its row and lifts once
            (face 0.275 × 0.2 of its height up-left, 3D side, white border) at text0 + lift for 0.44 s.
     cta    `cta` after the last row starts: appears flat, its face lifts to 13.5 px (0.30 s, cubic-bezier(.4,0,.1,1)),
            holds, settles to the rest depth from +0.53 s (0.34 s ease-out); pressed twice (depth 3 / 2).
     bands  cells change every 0.1867 s. ---------- */
export const DURATION = 6;
const upE = cubicBezier(.1, 1, .5, 1), openE = cubicBezier(.1, .8, .3, 1), slideE = cubicBezier(.5, .7, .4, .8), ctaE = cubicBezier(.4, 0, .1, 1);
const eases = new Map<string, (x: number) => number>();
const ease = (b: readonly number[]) => { const k = b.join(); let f = eases.get(k); if (!f) { f = cubicBezier(b[0], b[1], b[2], b[3]); eases.set(k, f); } return f; };
export const M = {
  up: { t0: .02, d: .46 }, stagger: .08, flash: .25,
  open: .46, slide: { delay: .08, d: .26 }, lift: { up: .12, hold: .20, down: .12 },
  cta: { d: .3, peak: 13.5, settleAt: .53, settle: .34 },
  bandTick: .18667,
};

/* ---------- card + KV ---------- */
/** how far the card's free edge is raised: 0 at rest, 1 at `raised` */
export function raise(S: Spec, t: number) {
  if (S.motion.rest) return 0;
  const B = S.motion.back, back = ease(B.ease)(ph(t, B.t0, B.d));
  if (t < B.t0) return S.motion.startRaised ? 1 : upE(ph(t, M.up.t0, M.up.d));
  return 1 - back;
}
/** edge position (top or left) and the KV scale about the anchor; for a top edge the scale grows enough to cover
    the raised card when the KV box is short */
export function cardFrame(S: Spec, rest: number, t: number, vis: { x: number; y: number }) {
  const p = raise(S, t), C = S.card, edge = lerp(rest, C.raised, p);
  let kMax = 1 + C.k;
  if (C.edge === 'top') kMax = Math.max(kMax, (C.anchor[1] - C.raised) / (C.anchor[1] - vis.y));
  else kMax = Math.max(kMax, (C.anchor[0] - C.raised) / (C.anchor[0] - vis.x));
  return { p, edge, s: lerp(1, kMax, p) };
}

/** dark: the KV's offset below its place, rising in from t = 0 */
export function kvIn(S: Spec, t: number) {
  const K = S.dark?.kvIn;
  return K ? K.px * (1 - ease(K.ease)(ph(t, 0, K.d))) : 0;
}

/* ---------- text ---------- */
export const lineStart = (S: Spec, l: { i: number; sub: boolean }) => S.motion.text0 + M.stagger * l.i + (l.sub ? S.motion.subDelay : 0);
const riseOf = (S: Spec, t: number, s: number) => { const R = S.motion.rise; return R.px * (1 - ease(R.ease)(ph(t, s, R.d))); };
export type Piece = ReturnType<typeof textRuns>[number] & { base: number; size: number; color: string; dy: number };
/** pieces of every started row (rising, flash → its ink: a colour, or a colour per row; flash null = no flash) */
export function textFrame(S: Spec, lines: Line[], t: number, ink: string | ((l: Line) => string), flash: string | null = FLASH) {
  const out: Piece[] = [];
  for (const l of lines) {
    const s = lineStart(S, l);
    if (t < s) continue;
    const c = typeof ink === 'string' ? ink : ink(l), dy = riseOf(S, t, s), color = flash ? mix(flash, c, ph(t, s + S.motion.flash, M.flash)) : c;
    for (const r of textRuns(l)) out.push({ ...r, base: l.base, size: l.size, color, dy });
  }
  return out;
}
/** chip of a row: open 0..1 (from the centre), its word's x offset, rise dy, lift (face moved up-left, 3D side) */
export function chipFrame(S: Spec, l: Line, t: number, h: number) {
  const s = lineStart(S, l), o = s + S.motion.open;
  const open = t < o ? 0 : Math.max(.02, openE(ph(t, o, M.open))), slide = l.size * (1 - slideE(ph(t, o + M.slide.delay, M.slide.d)));
  const dy = t < s ? 0 : riseOf(S, t, s);
  const L = M.lift, a = S.motion.text0 + S.motion.lift;
  const k = t <= a || t >= a + L.up + L.hold + L.down ? 0 : Math.min(eOut(ph(t, a, L.up)), 1 - eIn(ph(t, a + L.up + L.hold, L.down)));
  return { open, slide, dy, lift: k > 0 ? { k, dx: h * .275 * k, dy: h * .2 * k, border: .95 * Math.min(1, k * 2), bw: h * .035 } : null };
}

/* ---------- CTA ---------- */
/** depth of the 3D side (face moved up-left by it); null before it appears */
export function ctaDepth(S: Spec, lines: Line[], t: number, rest: number) {
  const C = M.cta, P = S.motion.cta, last = lines[lines.length - 1], t0 = last ? lineStart(S, last) + P.delay : S.motion.text0;
  if (t < t0) return null;
  let d = C.peak * ctaE(ph(t, t0, C.d));
  if (t > t0 + C.settleAt) d = lerp(C.peak, rest, EASE.out.fn(ph(t, t0 + C.settleAt, C.settle)));
  for (const pt of P.press) {                       // press: down in 0.04 s, held, back in 0.05 s
    const a = t0 + pt, e = a + P.hold + .09;
    if (t > a && t < e) d = lerp(rest, P.depth, Math.min(ph(t, a, .04), 1 - ph(t, e - .05, .05)));
  }
  return d;
}

/* ---------- bands ---------- */
export const bandTick = (t: number) => Math.floor(Math.max(0, t - .005) / M.bandTick);
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
/** solid cells come in vertical runs of up to 3 (a column is cut in runs at a random offset, ~40 % of the runs solid);
    a new draw each tick (seeded) */
export function bandSolid(tick: number, g: number, cell: number) {
  const col = cell & 1, row = cell >> 1, off = Math.floor(hash(tick * 389 + g * 53 + col * 7 + 1) * 3);
  return hash(tick * 7919 + g * 131 + col * 17 + Math.floor((row + off) / 3) * 29 + 3) < .4;
}

/* ---------- model: everything the frame needs, shared by both versions ----------
     perfLayout(values, sizes)  — pure layout of the frame (logos, text rows, CTA, card, KV box, badge); compute it
                                  once (perfLayoutCached memoises it by its inputs)
     perfAt(layout, t)          — its state at time t */
type Size = { w: number; h: number } | null;
export type Sizes = { logo: Size; partner: Size; badgeIcon: Size };
/** the values a layout reads */
export type LayoutValues = Pick<Values, 'headline' | 'sub' | 'cta' | 'badge' | 'chip' | 'theme' | 'ctaColor' | 'style' | 'textX' | 'headSize' | 'subSize' | 'subWeight' | 'cardBox' | 'logoY'> & { accentRows?: string };

/** the frame's spec with the logo row's y and the card box of the values ("x0,y0,x1,y1"; for a card whose top edge follows the text, y0 is
    ignored). The bands stay on the card's right edge; under-the-text frames (vuong / doc) keep the logo row and the
    badge on the card's left edge (doc ads 10 / 13: card and logo both at x 128 / 116) */
export function specOf(cardBox = '', logoY = '', style: Style = 'waves') {
  const S0 = style === 'dark' ? darkSpec(DOC) : DOC, ly = parseFloat(logoY), n = (cardBox ?? '').split(',').map(Number);
  const S = isFinite(ly) ? { ...S0, logo: { ...S0.logo, y: ly } } : S0;
  if (n.length !== 4 || !n.every(isFinite) || n[2] <= n[0] || n[3] <= n[1]) return S;
  const [x0, y0, x1, y1] = n, C = S.card, B = S.badge, dx = C.edge === 'top' ? x0 - C.x0 : 0;
  return {
    ...S,
    card: { ...C, x0, y0, x1, y1, anchor: [C.anchor[0] + ((x0 + x1) - (C.x0 + C.x1)) / 2, C.anchor[1]] as [number, number] },
    bands: { ...S.bands, x: x1 - S.bands.w },
    logo: { ...S.logo, x: S.logo.x + dx }, text: { ...S.text, x: S.text.x + dx },
    badge: { ...B, x: B.x + dx, textX: B.textX + dx, icon: { ...B.icon, x: B.icon.x + dx } },
  };
}

/** the light spec turned into the measured dark layout (see Spec.dark): frame card (fixed), its logo row / text /
    bands, static card, the rows' timing */
export function darkSpec(S: Spec): Spec {
  const D = S.dark;
  if (!D) return S;
  const C = D.card;
  return {
    ...S, logo: D.logo, text: { ...S.text, ...D.text }, bands: D.bands,
    card: { ...S.card, x0: C.x0, y0: C.y0, x1: C.x1, y1: C.y1, notch: C.notch, bl: C.bl, tr: undefined, r: C.r, fixed: true, edge: 'top',
      anchor: [(C.x0 + C.x1) / 2, C.y1], k: 0 },
    motion: { ...S.motion, text0: D.text0, subDelay: D.subDelay, rest: true },
  };
}

/** the card box plus `room` beyond its free edge (top or left) */
function kvBox(card: { x0: number; y0: number; x1: number; y1: number }, edge: Spec['card']['edge'], room: number): Rect {
  if (edge === 'top') return { x: card.x0, y: card.y0 - room, w: card.x1 - card.x0, h: card.y1 - card.y0 + room };
  return { x: card.x0 - room, y: card.y0, w: card.x1 - card.x0 + room, h: card.y1 - card.y0 };
}
export function perfLayout(v: LayoutValues, sz: Sizes) {
  const style = styleOf(v.style), S = specOf(v.cardBox, v.logoY, style), th = themeOf(v.chip, palette(v.theme).bg, palette(v.theme).wave, v.ctaColor, style);
  const logos = logoRects(S, sz.logo, sz.partner), badge = badgeLayout(S, v.badge, sz.badgeIcon);
  const tl = textLayout(S, v, logos.bottom != null ? logos.bottom + S.text.base0 : S.text.base0None);
  const card = cardBox(S, tl), C = S.card, framed = style === 'waves' || style === 'red', room = framed ? C.room : 0;
  /** dark with a measured layout: the KV fills the frame card under the text */
  const darkCard = style === 'dark' && !!S.dark, kvTop = tl.lines.length || tl.cta ? tl.bottom + (S.dark?.kvGap ?? 0) : card.y0;
  /** KV box: the card plus `room` beyond its free edge (for what pokes out of it); without a card (tet) the card box */
  const vis: Rect = darkCard ? { x: card.x0, y: kvTop, w: card.x1 - card.x0, h: card.y1 - kvTop } : kvBox(card, C.edge, room);
  const n = parseInt(v.accentRows ?? ''), accentDefault = style === 'dark' ? 1 : 0, accent = isFinite(n) && n >= 0 ? n : accentDefault;
  return { S, style, th, logos, badge, tl, card, vis, framed, darkCard, accent };
}
export type PerfLayout = ReturnType<typeof perfLayout>;

/** text widths come from font metrics: the key changes when web fonts finish loading */
const fontsKey = () => {
  if (typeof document === 'undefined') return 0;
  let n = 0;
  document.fonts.forEach(f => { if (f.status === 'loaded') n++; });
  return n;
};
const cache = new Map<string, PerfLayout>();
export function perfLayoutCached(v: LayoutValues, sz: Sizes) {
  const k = JSON.stringify([v.headline, v.sub, v.cta, v.badge, v.chip, v.theme, v.ctaColor, v.style, v.textX, v.headSize, v.subSize, v.subWeight, v.cardBox, v.logoY, v.accentRows, sz, fontsKey()]);
  let L = cache.get(k);
  if (!L) {
    L = perfLayout(v, sz);
    if (cache.size > 64) cache.clear();
    cache.set(k, L);
  }
  return L;
}

/** row colour: ink; the first `accentRows` headline rows in the theme colour (dark ads: 1 — 08 / 11 / 12; 09 has 2) */
export const inkOf = (L: PerfLayout) => (l: { i: number; sub: boolean }) => l.i < L.accent && !l.sub ? L.th.chip : L.th.ink;
/** the text is painted over the card (dark: the card is the frame's background), else under it (rows come out from
    behind the card's edge) — the paint order of a frame */
export const textOverCard = (L: PerfLayout) => L.darkCard;

export function perfAt(L: PerfLayout, t: number) {
  const { S, card, tl } = L, rest = S.card.edge === 'top' ? card.y0 : card.x0;
  const cf = cardFrame(S, rest, t, L.vis);
  const pts = cardPts(S, card, cf.edge, L.badge);
  return {
    cf, pts, d: cardD(S, pts),
    pieces: textFrame(S, tl.lines, t, inkOf(L), L.darkCard ? null : undefined),
    chips: tl.lines.filter(l => l.chip).map(l => ({ l, c: l.chip!, f: chipFrame(S, l, t, l.chip!.h) })),
    cta: tl.cta ? ctaDepth(S, tl.lines, t, S.cta.lift) : null,
    tick: bandTick(t),
    /** KV slide (dark: rises from below at t = 0) */
    kvDy: L.darkCard ? kvIn(S, t) : 0,
  };
}
export type PerfFrame = ReturnType<typeof perfAt>;

/* ---------- paint: small paint specs shared by Scene.tsx and canvas.ts ---------- */
export const BANDS_URL = '/momo/bands.png', TET_URL = '/momo/perf/tet_clouds.webp';

/** chip face stripes "/" (ad 35, chip 60 px tall: period 18.7, dark 7, first dark band 6 px in) */
export const CHIP_ST = (h: number) => ({ period: h * .311, dark: h * .117, phase: h * .1, radius: h * .055 });

/** CTA at depth d: face top-left (fx, fy), offset to its base (dx, dy), side shown, white line (inset `rim`, `line` wide)
    between a 2 px rim and the face (same pink), corner radius (r / line / r − rim: CSS twins .ctaFace / .ctaLine in
    scene.module.css) */
export function ctaGeom(L: PerfLayout, d: number) {
  const c = L.tl.cta!, rest = L.S.cta.lift, k = .93;       // rest: face 8 × 7 px up-left of its base (measured)
  const bx = c.x + rest, by = c.y + rest * k;
  return { fx: bx - d, fy: by - d * k, dx: d, dy: d * k, side: d > .3, rim: 2, line: 2, r: 5 };
}

/** "red" ads (22 / 29 / 33 / 34 / 79): the card behind the KV is red — horizontal ramp across the card box
    (sampled on 29 / 33 at the card's left, middle, right; CSS twin: .red in scene.module.css) */
export const RED_CARD = { stops: [[0, '#D52448'], [.5, '#DA3A5E'], [1, '#B80A28']] as [number, string][] };
/** fonts to load before drawing: Display (headline, chips, CTA), Sans 400–700 (subline weights, badge 500) */
export const PERF_FONTS = ['400 70px "Momo Trust Display"', '400 30px "Momo Trust Sans"', '500 30px "Momo Trust Sans"', '600 30px "Momo Trust Sans"', '700 30px "Momo Trust Sans"'];
