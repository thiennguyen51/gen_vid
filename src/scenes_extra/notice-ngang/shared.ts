/* "Thông báo" announcement (SUPPORT/pccc.mp4, 1920×1080, 30 fps, 10 s): geometry measured on the clip's frames
   (edges read at 50 % coverage), then the motion (below). Shared by the Design and Render versions.
   Pieces: light-yellow page with wavy horizontal stripes fading in toward the right edge, momo logo top-left, kicker
   (Display, black) + title rows (Display, accent pink) + bullet paragraphs (Sans, **bold** runs, pink "›" dots, wrapped
   to the text column), illustration panel on the right (body + a shorter strip on its left, square corners), "momo"
   barcode bands over the panel's right edge. */
import { eOut, lerp, mix, ph } from '../../scenes/_kit/anim';
import { FD, FS } from '../../scenes/_kit/canvas';

export const W = 1920, H = 1080;
export const INK = '#000000';
/** sky of the illustration: under the picture, shows only through a transparent / letterboxed one */
export const PANEL_FILL = '#FAEF7B';   // CSS twin: .panel

export const ASSET = {
  logo: '/momo/logo.png',      // 253×235, ink 64–167 × 64–159 → drawn 96 tall
  bands: '/momo/bands.png',    // 54×947, groups at png rows 0 / 368 / 736 → drawn ×1.0054 (groups at y 64 / 434 / 804)
};
export const LOGO = { x: 64, y: 64, w: 96 * 253 / 235, h: 96 };             // CSS twin: .logo
export const BANDS = { x: 1801, y: 64, w: 54 * 1.0054, h: 947 * 1.0054 };   // CSS twin: .bands

/* ---------- panel: body x bodyL–1856 × 62–1017 + strip x stripL–bodyL × 98.5–957.5 (square corners, no border).
   It enters wide (body from 940, strip from 658) and its left edges retract to 1024 / 958.5 (panelIn below). ---------- */
export const PANEL = { top: 62, bottom: 1017, right: 1856, stripTop: 98.5, stripBottom: 957.5, body: [940, 1024], strip: [658, 958.5] };
export const panelPts = (bodyL: number, stripL: number): [number, number][] => [
  [bodyL, PANEL.top], [PANEL.right, PANEL.top], [PANEL.right, PANEL.bottom], [bodyL, PANEL.bottom],
  [bodyL, PANEL.stripBottom], [stripL, PANEL.stripBottom], [stripL, PANEL.stripTop], [bodyL, PANEL.stripTop],
];
/** the picture is laid out (object-fit: cover) in this box, a little larger than the settled panel: the art is zoomed
    ×1.3 about (1917, 13) at the start and the wide panel then shows 10 px more on the left, 14 on the right, 12 on top */
export const ART = { x: 948, y: 50, w: 924, h: 967, ax: 1917, ay: 13, s0: 1.3 };   // CSS twin: .art (box, transform-origin)

/* ---------- page stripes: horizontal bands 31.8 px thick every 55.9 px (top edge at y = shift(x) + n·55.9), pushed
   up by a smooth trough centred at x 1513 (flat 30 px each side, cosine ramp over 350 px, 52.5 deep), colour fading in
   linearly from x 1217 (0) to x 1866 (full). Static for the whole clip. ---------- */
export const STRIPES = { period: 55.9, thick: 31.8, rest: 11.5, depth: 52.5, cx: 1513, flat: 30, ramp: 350, x0: 1217, x1: 1866 };
/** cosine ramp 0 → 1 over d = 0 … STRIPES.ramp */
function rampOf(d: number) {
  const S = STRIPES;
  if (d <= 0) return 0;
  if (d >= S.ramp) return 1;
  return (1 - Math.cos(Math.PI * d / S.ramp)) / 2;
}
export function stripeShift(x: number) {
  const S = STRIPES, d = Math.abs(x - S.cx) - S.flat, g = rampOf(d);
  return S.rest - S.depth * (1 - g);
}
/** all bands as SVG path data (usable by <path d>, canvas Path2D) */
export function stripesD() {
  const S = STRIPES, f = (v: number) => +v.toFixed(1), xs: number[] = [];
  for (let x = 1200; x < W; x += 8) xs.push(x);
  xs.push(W);
  let d = '';
  for (let n = 0; n * S.period + S.rest - S.depth < H; n++) {
    const top = xs.map(x => `${f(x)} ${f(stripeShift(x) + n * S.period)}`);
    const bot = xs.slice().reverse().map(x => `${f(x)} ${f(stripeShift(x) + n * S.period + S.thick)}`);
    d += `M${top.join('L')}L${bot.join('L')}Z`;
  }
  return d;
}
/** stripe colour from the page colour: same hue / saturation, lightness −0.09 (#FEF9D9 → ≈ #FBF4AC sampled) */
/** HSL hue sector (0…6) of r, g, b with max mx and chroma c0 */
function hueOf(r: number, g: number, b: number, mx: number, c0: number) {
  if (c0 === 0) return 0;
  if (mx === r) return ((g - b) / c0 + 6) % 6;
  if (mx === g) return (b - r) / c0 + 2;
  return (r - g) / c0 + 4;
}
/** r, g, b (before adding m) of hue sector h with chroma C and second component X */
function sectorRgb(h: number, C: number, X: number): [number, number, number] {
  if (h < 1) return [C, X, 0];
  if (h < 2) return [X, C, 0];
  if (h < 3) return [0, C, X];
  if (h < 4) return [0, X, C];
  if (h < 5) return [X, 0, C];
  return [C, 0, X];
}
export function stripeColor(bg: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(bg.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, c0 = mx - mn;
  const s = c0 === 0 ? 0 : c0 / (1 - Math.abs(2 * l - 1));
  const h = hueOf(r, g, b, mx, c0);
  const L = Math.max(0, l - .09), C = (1 - Math.abs(2 * L - 1)) * s, X = C * (1 - Math.abs(h % 2 - 1)), m = L - C / 2;
  const [R, G, B] = sectorRgb(h, C, X);
  return '#' + [R, G, B].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}

/* ---------- text ---------- */
/** Display rows (kicker + title): cap 57.4 px (T 201.9–259.2) → 76.5 px (cap .75 em), tracking −0.6 px (rows 1.3 %
    narrower than the font's own spacing), baselines 259.8 + 91·i (Chrome snaps text to whole px: lands on 260/351/442).
    Bullets: Sans 40.3 px (cap 30.2), bold runs 700; first baseline 100.3 under the last title row, rows 48.3 apart,
    96.3 between paragraphs; text at x 105.5, wrapped at x 920. Dot: Ø 30 at x 79.5, centred on the cap height. */
export const HEAD = { x: 64.5, size: 76.5, base0: 259.8, pitch: 91, tracking: -.6 };                      // CSS twin: .head
export const BUL = { x: 105.5, size: 40.3, bold: 700, gap: 100.3, pitch: 48.3, para: 96.3, right: 920 };   // CSS twin: .bul / .bold
export const DOT = { cx: 79.5, r: 15, cap: .75 * BUL.size };
/** chevron in the dot: white stroke 3.6, points relative to the dot centre */
export const CHEVRON = { pts: [[-3.5, -6.5], [4, 0], [-3.5, 6.5]] as [number, number][], lw: 3.6 };   // CSS twin: .chevron

export const fontHead = () => `400 ${HEAD.size}px ${FD}`;
export const fontBul = (bold: boolean) => `${bold ? BUL.bold : 400} ${BUL.size}px ${FS}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
const widthOf = (text: string, font: string) => { mctx!.font = font; return mctx!.measureText(text).width; };
/** CSS line box of a font (line-height = ascent + descent): the baseline is `asc` below its top */
export function lineBox(font: string) { mctx!.font = font; const m = mctx!.measureText('Hg'); return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent }; }

export type Run = { x: number; text: string; bold: boolean };
export type HeadRow = { i: number; base: number; text: string; kicker: boolean };
export type BulletRow = { base: number; runs: Run[] };
export type Bullet = { i: number; dotY: number; rows: BulletRow[] };

const rowsOf = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/** "a **b** c" → pieces with their weight */
export function parseBold(line: string) {
  const out: { text: string; bold: boolean }[] = [], re = /\*\*([^*]+)\*\*/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push({ text: line.slice(last, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), bold: false });
  return out;
}

/** words (break units) of a paragraph: pieces glued without spaces (e.g. bold "2026" + regular ","); `sp` = weight of
    the space before the word */
type Word = { sp: boolean | null; pieces: { text: string; bold: boolean }[] };
function wordsOf(line: string) {
  const words: Word[] = [];
  let cur: Word | null = null, sp: boolean | null = null;
  for (const p of parseBold(line)) {
    for (const [k, w] of p.text.split(' ').entries()) {
      if (k > 0) { cur = null; sp = p.bold; }          // a space: what follows starts a new word
      if (!w) continue;
      if (!cur) { cur = { sp, pieces: [] }; words.push(cur); sp = null; }
      cur.pieces.push({ text: w, bold: p.bold });
    }
  }
  return words;
}

/** a row of words → runs of one weight each (spaces included), placed left to right */
function runsOf(ws: Word[], x0: number): Run[] {
  const flat: { text: string; bold: boolean }[] = [];
  ws.forEach((w, i) => {
    if (i > 0) flat.push({ text: ' ', bold: w.sp ?? false });
    flat.push(...w.pieces);
  });
  const merged: { text: string; bold: boolean }[] = [];
  for (const p of flat) { const l = merged[merged.length - 1]; if (l && l.bold === p.bold) l.text += p.text; else merged.push({ ...p }); }
  let x = x0;
  return merged.map(r => { const run = { x, text: r.text, bold: r.bold }; x += widthOf(r.text, fontBul(r.bold)); return run; });
}
const rowWidth = (ws: Word[]) => { const r = runsOf(ws, 0), l = r[r.length - 1]; return l ? l.x + widthOf(l.text, fontBul(l.bold)) : 0; };

/** Display rows (kicker first, if any) and the bullet paragraphs, wrapped greedily at BUL.right */
export function noticeLayout(kicker: string, title: string, bullets: string) {
  const head: HeadRow[] = [];
  if (kicker.trim()) head.push({ i: 0, base: HEAD.base0, text: kicker.trim(), kicker: true });
  for (const t of rowsOf(title)) head.push({ i: head.length, base: HEAD.base0 + head.length * HEAD.pitch, text: t, kicker: false });
  const maxW = BUL.right - BUL.x, list: Bullet[] = [];
  let base = (head.length ? head[head.length - 1].base : HEAD.base0 - HEAD.pitch) + BUL.gap;
  rowsOf(bullets).forEach((p, i) => {
    const rows: BulletRow[] = [];
    let cur: Word[] = [];
    for (const w of wordsOf(p)) {
      if (cur.length && rowWidth([...cur, w]) > maxW) { rows.push({ base, runs: runsOf(cur, BUL.x) }); base += BUL.pitch; cur = []; }
      cur.push(cur.length ? w : { ...w, sp: null });
    }
    if (cur.length) rows.push({ base, runs: runsOf(cur, BUL.x) });
    list.push({ i, dotY: rows[0].base - DOT.cap / 2, rows });
    base += BUL.para;
  });
  return { head, bullets: list };
}

/* ---------- motion ----------
   Motion of the notice (pccc.mp4, read frame by frame at 30 fps; pure functions of t shared by both versions).
     0 – 0.33 s   panel: left edges retract (body 940 → 1024, strip 658 → 958.5) while the art zooms ×1.3 → 1 about
                  (1917, 13); both sine in-out, frames 0–10
     0 – 0.6 s    bands: the whole strip flips every 2 frames  mirror → as is → upside down → rotated 180° → …,
                  as is from frame 18
     0.37 s       kicker: rises 14 px, fades in, pink → black (frames 11–15, sine in; opacity sine in-out)
     0.49 s       title row 1: rises 14.6 px ((1 − u)^1.5 over 3 frames), fades in over 1.7 frames
     0.58 s       title row 2: rises 15 px ((1 − u)^2.5 over 11.5 frames), fades in (sine out, 4.8 frames)
                  — further rows: the same as row 2, every 2.75 frames
     0.68 s       bullets (all together): rise 50 px + fade in (cubic out, 9.5 frames); dots grow from their centre
                  (quad out, 8.5 frames)
   After 1 s only the illustration moves (the character's own animation: a video field can carry it). */

const F = 1 / 30;
const sineIO = (u: number) => (1 - Math.cos(Math.PI * u)) / 2;
const sineIn = (u: number) => 1 - Math.cos(u * Math.PI / 2);
const sineOut = (u: number) => Math.sin(u * Math.PI / 2);
const quadOut = (u: number) => 1 - (1 - u) ** 2;

export const DURATION = 6;   // the source's 10 s, cut: everything is in at 1 s, 5 s kept to read

/* ---------- panel ---------- */
export function panelIn(t: number) {
  const e = sineIO(ph(t, 0, 10 * F));
  return { bodyL: lerp(PANEL.body[0], PANEL.body[1], e), stripL: lerp(PANEL.strip[0], PANEL.strip[1], e), s: lerp(ART.s0, 1, e) };
}

/** band strip orientation: [scaleX, scaleY] about its centre */
const FLIPS: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
export const bandFlip = (t: number): [number, number] => t >= 18 * F ? [1, 1] : FLIPS[Math.floor(t * 15 + 1e-6) % 4];

/* ---------- text ---------- */
/** a: opacity · dy: px below the resting place · c: 0 = accent colour → 1 = the row's own colour */
export type Reveal = { a: number; dy: number; c: number };

const KICKER_T0 = 11 * F, ROW0_T0 = 14.75 * F, ROW_STEP = 2.75 * F, BUL_AFTER = 3 * F;

export function headReveal(t: number, kicker: boolean, j: number): Reveal {
  if (kicker) {
    const u = ph(t, KICKER_T0, 4 * F);
    return { a: sineIO(u), dy: 14 * (1 - sineIn(u)), c: sineIn(u) };
  }
  const t0 = ROW0_T0 + j * ROW_STEP;
  if (j === 0) return { a: ph(t, t0, 1.7 * F), dy: 14.6 * (1 - ph(t, t0, 3 * F)) ** 1.5, c: 1 };
  return { a: sineOut(ph(t, t0 + .1 * F, 4.8 * F)), dy: 15 * (1 - ph(t, t0, 11.5 * F)) ** 2.5, c: 1 };
}

/** bullets start 3 frames after the last title row starts (0.68 s with 2 rows) */
export const bulletT0 = (titleRows: number) => ROW0_T0 + Math.max(0, titleRows - 1) * ROW_STEP + BUL_AFTER;
export function bulletReveal(t: number, t0: number) {
  const p = eOut(ph(t, t0, 9.5 * F));
  return { a: p, dy: 50 * (1 - p), dot: quadOut(ph(t, t0, 8.5 * F)) };
}

export const headColor = (kicker: boolean, accent: string, c: number) => kicker ? mix(accent, INK, c) : accent;
