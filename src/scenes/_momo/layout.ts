/* MoMo cover template — geometry measured from legacy/design/Bìa template 1 (PSD exports, 1920×1080)
   and from legacy/app/index.html (LAY0, notchPath, chip spec). Shared by the Design and Render versions. */
import { FD, FS } from '../_kit/canvas';

export const W = 1920, H = 1080;
export const BG = '#FDEFF4', INK = '#000000', FLASH = '#A50064';
export const CHIP_A = '#F95396', CHIP_B = '#CE297C';

export const ASSET = {
  pattern: '/momo/pattern.webp',   // 1103×1080, at (917, 0)
  bands: '/momo/bands.png',        // 54×947 "3 Bands" barcode
  logo: '/momo/logo.png',          // 253×235, drawn 101×93
  badge: '/momo/placeholder/badge.svg',  // 307×103 service badge (placeholder; was "Ví Trả Sau"), drawn 96 px tall
  card: '/momo/card.webp',         // step card fill (Step.png), 1920×1080 clipped to the card shape
};

/* ---------- notched boxes (card, main-visual frame) ---------- */
export type Notched = { x0: number; y0: number; x1: number; y1: number; tl: [number, number]; tr: [number, number]; bl: [number, number] };

/** Same outline as legacy notchPath (10 corners, every corner rounded r), as SVG path data:
    usable by CSS clip-path: path(), SVG <path d> and canvas new Path2D(d). */
export function notchD(c: Notched, r = 12) {
  const { x0, y0, x1, y1 } = c, [tlw, tlh] = c.tl, [trw, trh] = c.tr, [blw, blh] = c.bl;
  const P = [[x0 + tlw, y0], [x1 - trw, y0], [x1 - trw, y0 + trh], [x1, y0 + trh], [x1, y1], [x0 + blw, y1], [x0 + blw, y1 - blh], [x0, y1 - blh], [x0, y0 + tlh], [x0 + tlw, y0 + tlh]];
  const n = P.length, f = (v: number) => +v.toFixed(2);
  let d = `M${f((P[n - 1][0] + P[0][0]) / 2)} ${f((P[n - 1][1] + P[0][1]) / 2)}`;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n];
    const li = Math.hypot(p[0] - a[0], p[1] - a[1]), lo = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const din = [(p[0] - a[0]) / li, (p[1] - a[1]) / li], dout = [(b[0] - p[0]) / lo, (b[1] - p[1]) / lo];
    const sweep = din[0] * dout[1] - din[1] * dout[0] > 0 ? 1 : 0;      // right turn on screen = convex corner
    d += ` L${f(p[0] - din[0] * r)} ${f(p[1] - din[1] * r)} A${r} ${r} 0 0 ${sweep} ${f(p[0] + dout[0] * r)} ${f(p[1] + dout[1] * r)}`;
  }
  return d + ' Z';
}

// bottom-left notch fits the logo row: badge ends 41 px before the notch edge (badge 307×103 drawn 96 tall → 286.1 wide)
export const LOGOS = { x: 67, y: 921, logoW: 101, logoH: 93, badgeX: 67 + 142, badgeW: 307 * 96 / 103, badgeH: 96 };
export const CARD: Notched = { x0: 67, y0: 67, x1: 1852, y1: 1012, tl: [80, 61], tr: [70, 61], bl: [Math.round(LOGOS.badgeX + LOGOS.badgeW + 41 - 67), 127] };
export const KHUNG: Notched = { x0: 961, y0: 65, x1: 1856, y1: 1017, tl: [45, 135], tr: [136, 45], bl: [273, 45] };
export const BANDS = { icon: { x: 1798, y: 67 }, mv: { x: 1801, y: 72 }, w: 54, h: 947 };

/* Card fill, fitted to the PSD export (not legacy card.webp, which is darker toward the bottom-right):
   #FFEFF4 + pink from the top-left corner, linear along (450, 700) — G = 239 − 44·((790 − u) / 636)^1.9 — and a faint
   pink glow in the bottom-right corner. u = projection on the direction, from the frame's top-left (0, 0). */
const DIR = [450 / Math.hypot(450, 700), 700 / Math.hypot(450, 700)];
export const CARD_FILL = {
  base: '#FFEFF4',
  dir: DIR, len: 790,
  cssAngle: 180 - Math.atan(450 / 700) * 180 / Math.PI,      // the CSS gradient line starts at the top-left corner → u
  // w: how far toward the look's card.dark (0 = base; the source: G = 239 − 44 w, B linear in G — #FFEFF4 → #FFC3D8 at w 1)
  stops: Array.from({ length: 21 }, (_, i) => { const u = i * 790 / 20; return { u, w: Math.pow(Math.max(0, 790 - u) / 636, 1.9) }; }),
  glow: { x: 1852, y: 1012, r: 560, w: .18 },   // the source's 255,231,239
};

/* ---------- text ---------- */
export type TextSpec = {
  chipInline: boolean;   // true: chip + first headline line share a row; false: chip on its own row
  chip: { x: number; top: number; h: number; pad: number; textBase: number; size: number };
  title: { x: number; size: number; base0: number; lh: number };
  sub: { x: number; size: number; lh: number; gap: number };
  /** the text block ends before this x (the main visual / icon): longer rows shrink (fitRows) */
  maxRight: number;
};
// chip (PSD): h = 1.233 × its text size, top = baseline − 0.98 × size, 14 px padding each side
export const TEXT_ICON: TextSpec = {   // "k main visual"
  chipInline: true,
  chip: { x: 231, top: 197, h: 131, pad: 14, textBase: 301, size: 106.2 },
  title: { x: 226, size: 105, base0: 310, lh: 134 },
  sub: { x: 236, size: 74, lh: 90, gap: 140 },
  maxRight: 1080,   // the 3D icon (ICON_BOX, tilted) starts ~1110
};
export const TEXT_MV: TextSpec = {     // "có main visual"
  chipInline: false,
  chip: { x: 76, top: 70, h: 120, pad: 13.85, textBase: 165, size: 97.3 },
  title: { x: 65, size: 98, base0: 292.5, lh: 118 },
  sub: { x: 63, size: 67, lh: 81, gap: 121.5 },
  maxRight: 925,    // the main visual frame (KHUNG) starts at 961
};

export const fontOf = (fam: 'D' | 'S', size: number) => `400 ${size}px ${fam === 'D' ? FD : FS}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, fam: 'D' | 'S', size: number) { mctx!.font = fontOf(fam, size); return mctx!.measureText(text).width; }
/** distance from the top of a CSS line box (line-height = ascent + descent) to the baseline */
export function ascent(fam: 'D' | 'S', size: number) { mctx!.font = fontOf(fam, size); return mctx!.measureText('Hg').fontBoundingBoxAscent; }
export function lineBox(fam: 'D' | 'S', size: number) { mctx!.font = fontOf(fam, size); const m = mctx!.measureText('Hg'); return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent }; }

export type Chip = { x: number; top: number; w: number; h: number; text: string; textX: number; textBase: number; size: number };
/** text at x, then optionally a chip, then `tail` (a chip in the middle of a sentence) */
export type Row = { i: number; base: number; size: number; fam: 'D' | 'S'; x: number; text: string; chip?: Chip; tail?: { x: number; text: string } };

const lines = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/* ---------- rows kept clear of the picture: a row ending past maxRight shrinks its font's rows ---------- */
const rowLeft = (r: Row) => Math.min(r.x, r.chip?.x ?? Infinity);
/** where a row's ink ends: its text, its chip, the words after the chip */
function rowRight(r: Row) {
  let x = r.text ? r.x + measure(r.text, r.fam, r.size) : r.x;
  if (r.chip) x = Math.max(x, r.chip.x + r.chip.w);
  if (r.tail) x = Math.max(x, r.tail.x + measure(r.tail.text, r.fam, r.size));
  return x;
}
/** a row scaled by k from its left edge, its baseline kept (the chip's box and text, the tail with it) */
function scaleRow(r: Row, k: number): Row {
  const L = rowLeft(r), X = (x: number) => L + (x - L) * k, Y = (y: number) => r.base + (y - r.base) * k;
  return {
    ...r, x: X(r.x), size: r.size * k,
    chip: r.chip && { ...r.chip, x: X(r.chip.x), w: r.chip.w * k, h: r.chip.h * k, top: Y(r.chip.top), textX: X(r.chip.textX), textBase: Y(r.chip.textBase), size: r.chip.size * k },
    tail: r.tail && { ...r.tail, x: X(r.tail.x) },
  };
}
/** The rows of each font (the headline with its chips · the subline / label) shrunk together, by one factor each, so
    that none ends after maxRight — a long line no longer runs into the main visual / icon / phone. */
export function fitRows(rows: Row[], maxRight: number): Row[] {
  const k: Partial<Record<Row['fam'], number>> = {};
  for (const r of rows) {
    const L = rowLeft(r), R = rowRight(r);
    if (R > maxRight) k[r.fam] = Math.min(k[r.fam] ?? 1, (maxRight - L) / (R - L));
  }
  return rows.map(r => k[r.fam] ? scaleRow(r, k[r.fam]!) : r);
}

/** Rows of the cover text block, top to bottom (i = reveal order). */
export function coverRows(spec: TextSpec, chipText: string, title: string, sub: string): Row[] {
  const rows: Row[] = [], T = lines(title), Sb = lines(sub), c = spec.chip;
  const chip: Chip | undefined = chipText.trim() ? (() => {
    const text = chipText.trim(), w = measure(text, 'D', c.size) + c.pad * 2;
    return { x: c.x, top: c.top, w, h: c.h, text, textX: c.x + c.pad, textBase: c.textBase, size: c.size };
  })() : undefined;
  let k = 0;
  if (spec.chipInline) {
    const first = T.shift() ?? '';
    const x = chip ? chip.x + chip.w + measure(' ', 'D', spec.title.size) : spec.title.x;
    if (chip || first) rows.push({ i: 0, base: spec.title.base0, size: spec.title.size, fam: 'D', x, text: first, chip });
    k = 1;
  } else if (chip) rows.push({ i: rows.length, base: c.textBase, size: c.size, fam: 'D', x: c.x, text: '', chip });
  T.forEach((t, j) => rows.push({ i: rows.length, base: spec.title.base0 + (j + k) * spec.title.lh, size: spec.title.size, fam: 'D', x: spec.title.x, text: t }));
  const nTitle = T.length + k, last = spec.title.base0 + (nTitle - 1) * spec.title.lh;
  Sb.forEach((t, j) => rows.push({ i: rows.length, base: last + spec.sub.gap + j * spec.sub.lh, size: spec.sub.size, fam: 'S', x: spec.sub.x, text: t }));
  return fitRows(rows, spec.maxRight);
}
