/* howto-step: "Bước 3" of howto.mp4 (14.52 – 17.64 s): the step's content (stepAt, both versions); the Render
   version's op list is in canvas.ts. Below: the clip's layout, its motion and the geometry both versions draw.
   0 s cut: chip opens from its centre while rising 40 px, rows at .24 / .32 / .40 / .48 s; the camera pushes in on the
   phone (×1 → ×1.1, 0.01 – 0.84 s). 0.56 s: popup card cut in over the screen (rises 45 px), screen veiled.
   1.31 s: the tapping hand comes up from the lower right, presses the row (1.88 – 2.04 s, grey), radio on at 2.12 s,
   hand out. 2.74 s: phone drops, card shrinks to the middle (into the envelope of howto-end). */
import { EASE, clamp, cubicBezier, mix, ph } from '../_kit/anim';
import { FD, FS } from '../_kit/canvas';
import { parseBox } from '../_kit/types';
import { bandPattern } from '../_momo/motion';
import type { Values } from './config';

/* ---------- layout ----------
   "Góp ý MoMo" how-to clip (SUPPORT/howto.mp4, 1920×1080, 25 fps) — layout measured on its frames.
   Frame: light-green background with waves (bg.webp, logo baked in), an illustration panel on the right with two
   notched corners (the bottom-left one wraps the logo when the panel grows to full width), the pink "3 Bands" barcode
   on the panel's right edge. Text column on the left: headlines (Display, with handwritten Signature words in green),
   or a green striped chip + description (Sans bold). */
export const ASSET = {
  bg: 'momo/howto/bg.webp',              // f 3.60 (text cleared at the cut), panel area flattened
  sunburst: 'momo/howto/sunburst.webp',  // f 18.72, clean full-width panel (1757×970, rays centred at (905, 485))
  phone: 'momo/howto/phone.webp',        // hand + phone, pose B (see PHONE), screen cut out, green keyed out
  finger: 'momo/howto/finger.webp',      // tapping hand at 16.44 (195×333, drawn at (1617, 198) when tapping)
};

/* ---------- colours (sampled) ---------- */
export const INK = '#000000';
export const FLASH = '#FF4A9A';           // every new text line starts pink and turns black (extrapolated to the start)
export const SCRIPT = '#6AB43A';          // handwritten words (CSS .script)
export const CHIP = { base: '#69B437', stripe: '#407818', period: 37, dark: 13.5, phase: -2, radius: 6 };   // 45° "/" stripes (CSS .chip, .stripes)
export const PANEL_FILL = '#D4EBB9';      // CSS .panelFill
export const BAND = { x: 1812, cw: 26.5, ch: 27.1, rows: 8, groups: [55, 433, 812], solid: '#F78FBE', tex: 'rgba(247,143,190,.55)' };   // CSS .solid / .tex

/* ---------- panel: x0 → 1865, y 55 → 1025, notches top-left (w × h) and bottom-left; corners r 10 ---------- */
export const PANEL = {
  top: 55, bottom: 1025, right: 1865, r: 10,
  narrow: { x: 921.5, tl: [48, 42.5], bl: [58, 57] },     // cover / step / end slides
  full: { x: 55, tl: [67.5, 43], bl: [160.5, 156.5] },    // end transition: wraps the logo
};

/** panel outline for a grow fraction g (0 narrow → 1 full) as SVG path data, rounded corners */
export function panelD(g: number) {
  const N = PANEL.narrow, F = PANEL.full, L = (a: number, b: number) => a + (b - a) * g;
  const x0 = L(N.x, F.x), tlw = L(N.tl[0], F.tl[0]), tlh = L(N.tl[1], F.tl[1]), blw = L(N.bl[0], F.bl[0]), blh = L(N.bl[1], F.bl[1]);
  const { top: y0, bottom: y1, right: x1 } = PANEL;
  const P: [number, number][] = [[x0 + tlw, y0], [x1, y0], [x1, y1], [x0 + blw, y1], [x0 + blw, y1 - blh], [x0, y1 - blh], [x0, y0 + tlh], [x0 + tlw, y0 + tlh]];
  return roundPoly(P, PANEL.r);
}
export function roundPoly(P: [number, number][], r: number) {
  const n = P.length, f = (v: number) => +v.toFixed(2);
  let d = `M${f((P[n - 1][0] + P[0][0]) / 2)} ${f((P[n - 1][1] + P[0][1]) / 2)}`;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n];
    const li = Math.hypot(p[0] - a[0], p[1] - a[1]), lo = Math.hypot(b[0] - p[0], b[1] - p[1]), rr = Math.min(r, li / 2, lo / 2);
    const din = [(p[0] - a[0]) / li, (p[1] - a[1]) / li], dout = [(b[0] - p[0]) / lo, (b[1] - p[1]) / lo];
    const sweep = din[0] * dout[1] - din[1] * dout[0] > 0 ? 1 : 0;
    d += ` L${f(p[0] - din[0] * rr)} ${f(p[1] - din[1] * rr)} A${f(rr)} ${f(rr)} 0 0 ${sweep} ${f(p[0] + dout[0] * rr)} ${f(p[1] + dout[1] * rr)}`;
  }
  return d + ' Z';
}
/** centre of the panel (the sunburst and the envelope follow it while the panel grows) */
export const panelCx = (g: number) => (PANEL.narrow.x + (PANEL.full.x - PANEL.narrow.x) * g + PANEL.right) / 2;

/* ---------- fonts ---------- */
export type Fam = 'D' | 'S' | 'G';
export function fontOf(fam: Fam, size: number, weight = 400) {
  if (fam === 'G') return `400 ${size}px 'Momo Signature', cursive`;
  return `${weight} ${size}px ${fam === 'D' ? FD : FS}`;
}
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, font: string) {
  mctx!.font = font; const m = mctx!.measureText(text);
  return { w: m.width, asc: m.actualBoundingBoxAscent };
}

/* ---------- text blocks ---------- */
/** one run of a row: `font` is what the canvas draws (and measures) with; fam + size are the same font for the Design
    version's CSS (.display / .sans / .script in scene.module.css, size as --size) */
export type Run = { text: string; font: string; fam: Fam; size: number; x: number; w: number; script: boolean; color: string };
export type Line = { runs: Run[]; base: number; delay: number };
const lines = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/* chip + description: chip (Display, white on green stripes) then description rows (Sans bold) */
export type ChipSpec = {
  x: number; top: number; h: number; size: number; pad: number; textBase: number;    // textBase: baseline below the chip top
  rowX: number; desc: number; descWeight: number; base0: number; pitch: number; maxW: number;
};
// step "Bước 3": chip 56–419.5 × 55.5–173, B baseline 150.5; rows baselines 260.5 / 349.5 / 438.5 / 527.5
export const CHIP_STEP: ChipSpec = { x: 56, top: 55.5, h: 117.5, size: 95.5, pad: 19.5, textBase: 95, rowX: 56, desc: 74.25, descWeight: 700, base0: 260.5, pitch: 89, maxW: 836 };

export type ChipBlock = { chip: { x: number; top: number; w: number; h: number; text: string; font: string; tx: number; base: number } | null; rows: Line[] };
export function chipBlock(S: ChipSpec, chip: string, desc: string, rowDelays: number[]): ChipBlock {
  const c = chip.trim(), font = fontOf('D', S.size), tw = c ? measure(c, font).w : 0;
  const dl = lines(desc), dfont0 = fontOf('S', S.desc, S.descWeight);
  const k = Math.min(1, S.maxW / Math.max(1, ...dl.map(l => measure(l, dfont0).w)));
  const dsize = S.desc * k, dfont = fontOf('S', dsize, S.descWeight);
  return {
    chip: c ? { x: S.x, top: S.top, w: tw + S.pad * 2, h: S.h, text: c, font, tx: S.x + S.pad, base: S.top + S.textBase } : null,
    rows: dl.map((t, i) => ({ runs: [{ text: t, font: dfont, fam: 'S' as Fam, size: dsize, x: S.rowX, w: measure(t, dfont).w, script: false, color: INK }],
      base: S.base0 + i * S.pitch * k, delay: rowDelays[Math.min(i, rowDelays.length - 1)] })),
  };
}

/* ---------- step: hand + phone ---------- */
/* phone.webp is the pose at the end of the camera push (16.44): drawn at (922, 55), 890×970. The camera scales it
   about (1406, 353): ×1/1.1 at the step start (14.52) → ×1 (15.36). Screen (inner bezel edge) in that pose: a trapezoid
   (top 375.8 wide, bottom 541.6), screenshot mapped with the perspective of those corners (aspect 0.4615 = iPhone). */
export const PHONE = {
  art: { x: 922, y: 55, w: 890, h: 970 },                  // CSS .phone
  pivot: [1406, 353] as [number, number], zoom: 1.1,
  quad: { tl: [1220.65, 178.2], tr: [1596.4, 178.2], bl: [1139.7, 927.4], br: [1681.3, 927.4] } as Record<'tl' | 'tr' | 'bl' | 'br', [number, number]>,
  radius: [40, 60] as [number, number],    // top, bottom corner radius of the screen
  aspect: 0.4615,
  veil: '255,232,243',                     // after the popup: #F2F2F7 → #FAEDF5 (α .6)
};
/* popup card (screen space): frosted rim 1033–1733 × 117–480, white card 1056–1704 × 136–457 (radius 20), lavender
   group, white rows 1078–1683 (radius 14) 130 tall, 20 apart; title Sans 700 28 px at +45, description 21 px at +78 /
   +109, radio r 12.5 at (1648.5, row centre). */
/* CSS twins (scene.module.css): .card, .cardGroup, .cardRow, .pressed, .cardTitle, .cardDesc, .radio, .on, .dot */
export const CARD = {
  x: 1056, top: 136, w: 648, r: 20, padTop: 18, padBottom: 23, gap: 20,
  rim: { l: 23, t: 19, r: 29, b: 23, radius: 18 },
  row: { x: 1078, w: 605, r: 14, title: 45, desc0: 78, descPitch: 31, bottom: 21, tx: 1099 },
  radio: { cx: 1648.5, r: 12.5, lw: 2.6 },
  title: { size: 28, weight: 700, color: '#1C1C1E' }, desc: { size: 21, weight: 400, color: '#7C7C80' },
  group: ['#F8F7FA', '#EEECF4'], pressed: '#E5E5E5', on: '#9E0064',
};
export type CardRow = { title: string; desc: string[]; tap: boolean };
/** "*Title\\nline\\nline\\n\\nTitle…" → rows; * marks the row the finger taps (first row if none) */
export function parseRows(s: string): CardRow[] {
  const rows = s.split(/\n\s*\n/).map(b => b.split('\n').map(l => l.trim()).filter(Boolean)).filter(b => b.length)
    .map(b => ({ title: b[0].replace(/^\*/, '').trim(), desc: b.slice(1), tap: b[0].startsWith('*') }));
  if (rows.length && !rows.some(r => r.tap)) rows[0].tap = true;
  return rows;
}
export function cardRows(rows: CardRow[]) {
  let y = CARD.top + CARD.padTop;
  const out = rows.map(r => {
    const h = CARD.row.desc0 + Math.max(0, r.desc.length - 1) * CARD.row.descPitch + CARD.row.bottom + (r.desc.length ? 0 : -33);
    const o = { ...r, y, h }; y += h + CARD.gap; return o;
  });
  return { rows: out, h: y - CARD.gap + CARD.padBottom - CARD.top };
}

/* ---------- motion ----------
   Motion of the howto clip (25 fps reads, times in s after the cut that starts a slide). Pure functions of t. */

/** the text "in" curve: rows rise 40 px and the chip opens from its centre along it — fitted on the chip width
    (.286 .589 .742 .835 .897 .939 .969 .986 .997 at +0.04 s steps): cubic-bezier(.1, .4, .1, 1), 0.39 s, from +0.016 s */
export const IN = cubicBezier(.1, .4, .1, 1);
export const IN_D = .39, IN_LAG = .016, RISE = 40;
export const inAt = (t: number, t0: number, d = IN_D) => IN(ph(t, t0 + IN_LAG, d));

/** a text row shown at T: 40 px below, rising; pink (#FF4A9A) → black linearly over 0.27 s from T − 0.02 */
export function rowIn(t: number, T: number, rise = RISE) {
  if (t < T - 1e-6) return null;
  return { dy: rise * (1 - inAt(t, T)), color: mix(FLASH, INK, clamp((t - T + .02) / .27)) };
}
/** chip: width fraction opened from the centre */
export const chipOpen = (t: number, T: number) => (t < T - 1e-6 ? 0 : inAt(t, T));

/** handwritten words: wiped in left → right; the first `a` of the width shows at once, the rest over d (cubic out) —
    Q "đề xuất hay" a .627 d .8 · "lắng nghe" .58 .65 · "Ý tưởng hay" .527 .8 */
export const scriptWipe = (t: number, T: number, a: number, d: number) => (t < T - 1e-6 ? 0 : a + (1 - a) * EASE.out.fn(ph(t, T, d)));

/** bands: a new pattern every 0.19 s, 9 changes then a hold (1.9 s cycle) — the clip changes at 0.36 + 1.9 n + 0.19 k */
export function bandCells(tSrc: number) {
  const u = tSrc - .36 + 1.9 * 4, c = Math.floor(u / 1.9), k = c * 9 + Math.min(8, Math.floor((u - c * 1.9) / .19));
  return [bandPattern(k, 0), bandPattern(k, 1), bandPattern(k + 3, 1)];
}

/* ---------- step (Bước 3, 14.52 s) ---------- */
/** camera push: phone scale 1 → 1.1 about (1406, 353), cubic-bezier(.8, 0, .2, 1) from +0.01 over 0.825 s (USB port
    905.8 → 961.1) */
export const ZOOM = cubicBezier(.8, 0, .2, 1);
export const camZoom = (t: number) => 1 + .1 * ZOOM(ph(t, .01, .825));
export const STEP = {
  rows: [.24, .32, .4, .48],     // description rows shown at
  pop: .56,                      // popup card cut in (15.08), rises 45 px with IN; screen veiled
  popRise: 45,
  reach: [1.31, .42],            // finger rest → tap (15.83 – 16.25)
  press: [1.88, 2.04],           // row pressed (grey) 16.40 – 16.56
  check: 2.12,                   // radio on 16.64
  leave: [2.04, .34],            // finger out to the right/down (16.56 – 16.90)
  exit: [2.74, .38],             // phone drops, card shrinks to the middle (17.26 – 17.64)
  dur: 3.12,
};
/** tapping hand: offset from its tap pose (tip on the radio) — rest at the lower right (tip (1701, 532) at 15.6) */
export function fingerAt(t: number) {
  const rest = [81, 324], out = [330, 210];
  const a = EASE.ease.fn(ph(t, STEP.reach[0], STEP.reach[1])), b = EASE.in.fn(ph(t, STEP.leave[0], STEP.leave[1]));
  return { dx: rest[0] * (1 - a) + out[0] * b, dy: rest[1] * (1 - a) + out[1] * b, gone: b >= 1 };
}
/** step out: the phone drops (USB port +1.3 / 6.5 / 15.8 / 30.9 / 54.6 px at 17.28 – 17.44, top ~+400 px at 17.60; the clip
    also pumps its size at 17.48 – 17.56, not reproduced) and its screen loses the veil (17.40 – 17.48); the card holds
    until 17.44 then shrinks to ×0.76 and drops 143 px (centre) by 17.60; cut at 17.64 */
export function stepExit(t: number) {
  const d = Math.max(0, t - STEP.exit[0]), late = Math.max(0, d - .18), p = ph(t, STEP.exit[0] + .18, .16);
  return {
    p: ph(t, STEP.exit[0], STEP.exit[1]),
    phoneDy: 1700 * d * d + 9000 * late * late,
    unveil: ph(t, STEP.exit[0] + .14, .08),
    card: { s: 1 - .24 * Math.pow(p, 1.3), dy: 143.5 * p * p, a: t < STEP.dur - .02 ? 1 : 0 },
  };
}

/* ---------- path data, picture sizes ---------- */
/** 2D affine matrix (CSS matrix(a, b, c, d, e, f) / ctx.transform(a, b, c, d, e, f)) */
export type M = [number, number, number, number, number, number];
export const rr = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const f = (v: number) => +v.toFixed(2);
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}`
    + `H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;
};
export const rectD = (x: number, y: number, w: number, h: number) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
export const polyD = (P: [number, number][]) => P.map(([x, y], i) => `${i ? 'L' : 'M'}${+x.toFixed(2)} ${+y.toFixed(2)}`).join('') + 'Z';

/** scale s about (cx, cy), then translate (dx, dy) */
export const scaleM = (s: number, cx: number, cy: number, dx = 0, dy = 0): M => [s, 0, 0, s, cx - s * cx + dx, cy - s * cy + dy];

/** image sizes known to the builder (DOM: once loaded, canvas: naturalWidth) */
export type Sizes = (key: string) => { w: number; h: number } | null;

/* ---------- geometry at t, read by both versions ----------
   The Design version (Scene.tsx) draws it as JSX, the Render version (canvas.ts) as its op list, element for element:
   both read the *At helpers below, so their numbers cannot drift. */
/** "3 Bands": 3 blocks × 8 rows × 2 cells, solid pink or a see-through pink texture (tSrc: time in the clip).
    Cells on whole px (crisp edges in both versions). */
export type Cell = { x: number; y: number; w: number; h: number; solid: boolean };
export function bandCellsAt(tSrc: number): Cell[] {
  const pats = bandCells(tSrc), out: Cell[] = [];
  const R = Math.round;
  BAND.groups.forEach((gy, g) => pats[g].forEach((solid, i) => {
    const x0 = R(BAND.x + (i & 1) * BAND.cw), x1 = R(BAND.x + ((i & 1) + 1) * BAND.cw), y0 = R(gy + (i >> 1) * BAND.ch), y1 = R(gy + ((i >> 1) + 1) * BAND.ch);
    out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, solid: !!solid });
  }));
  return out;
}

/* ---------- text ---------- */
/** a row on screen: baseline y, colour of its plain runs, and its handwritten runs with their wipe clip (frame coords) */
export type RowAt = { y: number; color: string; runs: Run[]; script: Run[]; clip: string };
/** rows shown from S + delay (rise + pink → black); handwritten runs wiped in (a, d: scriptWipe) */
export function rowsAt(lines: Line[], t: number, S: number, wipe?: { a: number; d: number }): RowAt[] {
  const out: RowAt[] = [];
  for (const l of lines) {
    const r = rowIn(t, S + l.delay); if (!r) continue;
    const y = l.base + r.dy, script = l.runs.filter(x => x.script);
    let clip = '';
    if (script.length) {       // one wipe over all the handwritten words of the row
      const x0 = script[0].x, x1 = script[script.length - 1].x + script[script.length - 1].w;
      const f = wipe ? scriptWipe(t, S + l.delay, wipe.a, wipe.d) : 1, xe = f >= 1 ? 1920 : x0 + (x1 - x0) * f;
      clip = rectD(x0 - 40, 0, xe - x0 + 40, 1080);
    }
    out.push({ y, color: r.color, runs: l.runs.filter(x => !x.script), script, clip });
  }
  return out;
}

/** "/" stripes over a box (CSS: repeating-linear-gradient(135deg …) from the box's top-left corner) */
function stripesD(x: number, y: number, w: number, h: number) {
  const P = CHIP.period, a = ((CHIP.phase % P) + P) % P;
  let d = '';
  for (let sx = x + a - Math.ceil(h / P + 1) * P; sx < x + w + h; sx += P)
    d += polyD([[sx, y], [sx + CHIP.dark, y], [sx + CHIP.dark - h, y + h], [sx - h, y + h]]);
  return d;
}
/** chip opening from its centre at S (rising with the rows when `rise`); its text follows the opening's left edge at 71 %
    (measured: text offset / edge offset .68 – .73 over 3.64 – 3.88 s), cut on the right. Box, text x and baseline at t,
    the opening (open), the rounded shape (shape) and the stripes as path data; null while closed. */
export function chipAt(b: ChipBlock, t: number, S: number, rise: boolean) {
  const c = b.chip, o = c ? chipOpen(t, S) : 0;
  if (!c || o <= 0) return null;
  const dy = rise ? rowIn(t, S)?.dy ?? 0 : 0, cx = c.x + c.w / 2, half = c.w * o / 2, top = c.top + dy;
  return {
    x: c.x, top, w: c.w, h: c.h, text: c.text, font: c.font, tx: c.tx + .71 * (cx - half - c.x), base: c.base + dy,
    open: rectD(cx - half, top - 4, half * 2, c.h + 8), shape: rr(c.x, top, c.w, c.h, CHIP.radius), stripes: stripesD(c.x, top, c.w, c.h),
  };
}

/* ---------- step: hand + phone with the screenshot in perspective ---------- */
type Pt = [number, number];
/** unit square → quad (tl, tr, br, bl) projective map (Heckbert) */
function squareToQuad(q: typeof PHONE.quad) {
  const [x0, y0] = q.tl, [x1, y1] = q.tr, [x2, y2] = q.br, [x3, y3] = q.bl;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return (u: number, v: number): Pt => { const w = g * u + h * v + 1; return [(a * u + b * v + x0) / w, (d * u + e * v + y0) / w]; };
}
const MAP = squareToQuad(PHONE.quad);
/** a point of the screenshot (fractions u, v of the screen) → pose-B coordinates */
export const screenPt = (u: number, v: number) => MAP(u, v);

/** rounded screen outline (pose B) */
function screenD() {
  const q = PHONE.quad, [rt, rb] = PHONE.radius, P: Pt[] = [q.tl, q.tr, q.br, q.bl];
  // corner radii differ top / bottom: round each corner by its own radius
  const n = P.length, f = (v: number) => +v.toFixed(2), rs = [rt, rt, rb, rb];
  let d = `M${f((P[n - 1][0] + P[0][0]) / 2)} ${f((P[n - 1][1] + P[0][1]) / 2)}`;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n], r = rs[i];
    const li = Math.hypot(p[0] - a[0], p[1] - a[1]), lo = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const din = [(p[0] - a[0]) / li, (p[1] - a[1]) / li], dout = [(b[0] - p[0]) / lo, (b[1] - p[1]) / lo];
    d += ` L${f(p[0] - din[0] * r)} ${f(p[1] - din[1] * r)} Q${f(p[0])} ${f(p[1])} ${f(p[0] + dout[0] * r)} ${f(p[1] + dout[1] * r)}`;
  }
  return d + ' Z';
}
/** the screen outline as path data (.screen clip-path, .veil path) */
export const SCREEN_D = screenD();
const STRIPS = 96;
/** screenshot (object-fit: cover to the iPhone aspect, top anchored) as 96 horizontal strips, each the row band of the
    picture (s: sx, sy, sw, sh) stretched to the trapezoid's width at that height — the perspective of the 4 corners */
export function stripsAt(n: { w: number; h: number }) {
  const A = PHONE.aspect, sw = Math.min(n.w, n.h * A), sh = sw / A, sx = (n.w - sw) / 2;
  const out: { x: number; y: number; w: number; h: number; s: [number, number, number, number] }[] = [];
  for (let i = 0; i < STRIPS; i++) {
    const v0 = i / STRIPS, v1 = (i + 1) / STRIPS, vm = (v0 + v1) / 2;
    const y0 = MAP(.5, v0)[1], y1 = MAP(.5, v1)[1], xl = MAP(0, vm)[0], xr = MAP(1, vm)[0];
    out.push({ x: xl, y: y0, w: xr - xl, h: y1 - y0 + .6, s: [sx, v0 * sh, sw, (v1 - v0) * sh] });
  }
  return out;
}

/** popup card (screen space): frosted rim path, card height, rows (pressed row grey, tapped radio filled once checked) */
export function cardAt(rows: CardRow[], pressed: boolean, checked: boolean) {
  const L = cardRows(rows), C = CARD, R = C.rim, h = L.h;
  return {
    h, rim: rr(C.x - R.l, C.top - R.t, C.w + R.l + R.r, h + R.t + R.b, R.radius),
    rows: L.rows.map(r => ({ ...r, pressed: r.tap && pressed, on: r.tap && checked, cy: r.y + r.h / 2 })),
  };
}

/** the tapped point (screen space): the tapped row's radio, or a point of the screenshot (u, v) through the camera */
function tapTarget(rows: CardRow[], tap: { u: number; v: number } | null, cam: M): Pt | null {
  if (rows.length) {
    const L = cardRows(rows), r = L.rows.find(x => x.tap) ?? L.rows[0];
    return [CARD.radio.cx, r.y + r.h / 2];
  }
  if (!tap) return null;
  const [x, y] = screenPt(tap.u, tap.v);
  return [cam[0] * x + cam[4], cam[3] * y + cam[5]];
}

/** a point given as fractions of the picture (box field) → fractions of the screen (after the cover crop) */
export function picToScreen(key: string, size: Sizes, fx: number, fy: number) {
  const n = size(key); if (!n) return null;
  const sw = Math.min(n.w, n.h * PHONE.aspect), sh = sw / PHONE.aspect;
  return { u: (fx * n.w - (n.w - sw) / 2) / sw, v: fy * n.h / sh };
}

/** the phone side of a step at t (s after the cut): camera matrix, screen veil alpha, the popup card (matrix + layout),
    the tap ripple and the tapping hand's corner (null when not shown) */
export function phoneAt(t: number, rows: CardRow[], tap: { u: number; v: number } | null) {
  const ex = stepExit(t), c = camZoom(t) / PHONE.zoom, [px, py] = PHONE.pivot;
  const cam = scaleM(c, px, py, 0, ex.phoneDy);
  const card = rows.length > 0, popped = card && t >= STEP.pop;
  const veil = popped ? .6 * clamp((t - STEP.pop) / .08) * (1 - ex.unveil) : 0;
  const pressed = t >= STEP.press[0] && t < STEP.press[1], checked = t >= STEP.check;
  let popup: (ReturnType<typeof cardAt> & { m: M; alpha: number }) | null = null;
  if (popped && ex.card.a > 0) {
    const rise = (rowIn(t, STEP.pop, STEP.popRise)?.dy ?? 0), L = cardRows(rows);
    const ccx = CARD.x + CARD.w / 2, ccy = CARD.top + L.h / 2;
    popup = { m: scaleM(ex.card.s, ccx, ccy, 0, rise + ex.card.dy), alpha: ex.card.a, ...cardAt(rows, pressed, checked) };
  }
  // tapping hand: tip (image (3, 10)) lands 28.5 px left / 12.6 px above the target (measured on the radio)
  const target = tapTarget(rows, tap, cam), f = fingerAt(t);
  let ripple: { x: number; y: number; r: number; fill: string; stroke: string } | null = null, finger: { x: number; y: number } | null = null;
  if (target && !f.gone && ex.p < 1) {
    if (!card && tap && pressed) {
      const p = clamp((t - STEP.press[0]) / .35), r = 14 + 46 * p;
      ripple = { x: target[0] - r, y: target[1] - r, r, fill: `rgba(255,255,255,${.7 * (1 - p)})`, stroke: `rgba(249,83,150,${.8 * (1 - p)})` };
    }
    finger = { x: target[0] - 31.5 + f.dx, y: target[1] - 22.6 + f.dy + ex.phoneDy };
  }
  return { cam, veil, popup, ripple, finger };
}
/** the veil over the screen once the popup is out */
export const veilFill = (a: number) => `rgba(${PHONE.veil},${a})`;

/** sunburst left: rays centred on the panel (x 905 in the picture) — .sunburst */
export const sunburstX = (g: number) => Math.round(panelCx(g) - 905);

/* ---------- howto-step ---------- */
export const SRC = 14.52;   // the cut in howto.mp4

/** the step's content (both versions): screenshot key, popup rows, tap point on the screen (no popup), chip block */
export function stepAt(v: Values, size: Sizes) {
  const rows = parseRows(v.rows), b = parseBox(v.tap);
  const tap = !rows.length && b ? picToScreen('screen', size, b.x + b.w / 2, b.y + b.h / 2) : null;
  return { screen: v.screen ? 'screen' : '', rows, tap, chip: chipBlock(CHIP_STEP, v.chip, v.desc, STEP.rows) };
}
