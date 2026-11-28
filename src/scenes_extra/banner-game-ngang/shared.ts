/* Banner game ngang — measured on GAME - Chọn đúng trúng xu - Gu Sống 1 (1920×1080, 25 fps, 6 s). Pure functions of t,
   shared by Scene.tsx and canvas.ts.
   Same family as _banner (pink stripes, notched card, "momo" bands on the right edge, logo bottom-left) but its own
   geometry and motion: the card opens from the middle while the KV zooms out, the headline rises in, then blinks pink. */
import { eOut, ph } from '../../scenes/_kit/anim';
import { roundPoly } from '../../scenes/_banner/layout';
import { measure } from '../../scenes/_momo/layout';

export const W = 1920, H = 1080;
export const BG = '#FDEBF4', INK = '#000000';   // CSS twin: .root
export const CARD_FILL = '#F39A9A';          // under the KV (only seen with a transparent / missing KV) — CSS twin: .card

/* ---------- background stripes: horizontal sine bands, fading in toward the right ---------- */
// band centre y = 41 + 40k + 15·cos(2π(x − 1302) / 412), 19.5 px thick, #F9C2DC; opacity ramps from x 905 to 1850
export const STRIPE = { color: '#F9C2DC', pitch: 40, c0: 41, amp: 15, wave: 412, phase: 1302, th: 19.5, x0: 905 };   // CSS twin of color: .fade
/** opacity along x (measured G of the band every 100 px), as gradient stops [x, alpha] */
export const STRIPE_FADE: [number, number][] = [[905, 0], [915, .05], [1000, .06], [1100, .15], [1200, .21], [1300, .28],
  [1400, .38], [1500, .5], [1600, .63], [1700, .78], [1800, .93], [1850, 1], [1920, 1]];
export function stripesD() {
  const S = STRIPE, f = (v: number) => +v.toFixed(1), c = (x: number) => S.c0 + S.amp * Math.cos(2 * Math.PI * (x - S.phase) / S.wave);
  const xs: number[] = [];
  for (let x = S.x0; x < W; x += 8) xs.push(x);
  xs.push(W);
  let d = '';
  for (let k = -2; k * S.pitch < H + S.pitch; k++) {
    const y = (x: number) => c(x) + k * S.pitch;
    d += xs.map((x, i) => `${i ? 'L' : 'M'}${f(x)} ${f(y(x) - S.th / 2)}`).join(' ');
    d += ' ' + xs.slice().reverse().map(x => `L${f(x)} ${f(y(x) + S.th / 2)}`).join(' ') + ' Z ';
  }
  return d;
}
export const STRIPES_D = stripesD();

/* ---------- card + key visual ---------- */
/** KV still box at rest (the card's bounding box) */
export const KV = { x: 975, y: 67.5, w: 873, h: 945 };   // CSS twin: .kv (box; transform-origin = INTRO.ax / ay − x / y)
/** card outline, left edge at L: top-left tab 27 × 36.5, bottom-left step 149 × 34, right edge steps out 1834 → 1848.5 at y 375 */
export const cardPts = (L: number): [number, number][] => [[L + 27, 67.5], [1834, 67.5], [1834, 375], [1848.5, 375], [1848.5, 1012.5],
  [L + 149, 1012.5], [L + 149, 978.5], [L, 978.5], [L, 104], [L + 27, 104]];
export const cardD = (L: number) => roundPoly(cardPts(L), 5);

/** intro: one curve for both — card left edge 543 → 975, KV ×2.05 → 1 about (1636, 1039).
    Remaining fraction (1 − u)^4.7, u over 0.016 – 0.576 s (fit of the per-frame left edge, ≤ 3 px). */
export const INTRO = { t0: .016, d: .56, p: 4.7, L0: 543, L1: 975, s0: 2.05, ax: 1636, ay: 1039 };
export function cardIn(t: number) {
  const I = INTRO, r = (1 - ph(t, I.t0, I.d)) ** I.p;
  return { L: I.L1 - (I.L1 - I.L0) * r, s: 1 + (I.s0 - 1) * r };
}

/* ---------- headline ---------- */
// Momo Trust Display 100 px, x 90, baselines 346 / 465.5 (119.5 px apart), black; a longer line shrinks the text to end
// before x 940 (the card starts at 975)
export const TEXT = { x: 90, base0: 346, lh: 119.5, size: 100, maxRight: 940 };   // CSS twin: .line (left, font)
export function headSize(lines: string[]) {
  const w = Math.max(0, ...lines.map(l => measure(l, 'D', 100)));
  return w > 0 ? Math.min(TEXT.size, (TEXT.maxRight - TEXT.x) * 100 / w) : TEXT.size;
}
/** each line rises 60 px while fading in (same cubic-out): line 1 0.372 s / 0.07 s, line 2 0.40 s / 0.30 s, then +0.04 s per line */
export function lineIn(i: number, t: number) {
  const [s, d] = i === 0 ? [.372, .07] : [.40 + (i - 1) * .04, .3];
  const e = eOut(ph(t, s, d));
  return { a: e, dy: 60 * (1 - e) };
}
/** blink: hard cuts black → colour (0.2 s) → black (0.2 s) → colour (0.24 s) → black; first at 1.14 s, every 2.72 s */
export const BLINK = { t0: 1.14, every: 2.72, on: [[0, .2], [.4, .64]] as [number, number][] };
export function textColor(t: number, blink: string) {
  if (t < BLINK.t0) return INK;
  const u = (t - BLINK.t0) % BLINK.every;
  return BLINK.on.some(([a, b]) => u >= a && u < b) ? blink : INK;
}
export const headLines = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/* ---------- logos ---------- */
export const LOGO = { x: 68, y: 881, w: 142, h: 132 };          // momo/logo.png (253×235) — CSS twin: .logo
export const GAME_LOGO = { x: 62, y: 60, w: 320, h: 144 };      // game sticker, contained in this box — CSS twin: .gameLogo

/** <img> object-fit: contain / cover in a box → drawn rect (shared so both versions place it the same) */
export function fitRect(iw: number, ih: number, b: { x: number; y: number; w: number; h: number }, fit: 'contain' | 'cover') {
  const k = (fit === 'contain' ? Math.min : Math.max)(b.w / iw, b.h / ih), w = iw * k, h = ih * k;
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
}

/* ---------- "momo" bands on the right edge: 3 groups × 8 rows × 2 cells, the same pattern in each group ---------- */
export const BANDS = { x: 1797, cw: 26.5, groups: [[68, 209], [432, 213], [803, 209]] as [number, number][], solid: '#F589B9' };   // CSS twin of solid: .solid
/** the cells change every 14/75 s (4⅔ frames) from 0.38 s; the pattern of each step read from the clip
    ('#' solid, '.' texture; 8 rows of left/right, top to bottom) — loops after the last one */
const TICK = { t0: .38, d: 14 / 75 };
const PATTERNS = [
  '.##..##.##.#...#', '##...##.#..##.##', '#..##.#.#.##...#', '#..#.##....#.###', '.###.#...##..#.#', '#..#.##....#.###',
  '###..#..###..#.#', '.###.#...##..#.#', '#..##.#.#.##...#', '.##.###...#.#.##', '.##.###...#.#.##', '#.#..##.#..#...#',
  '.#..###.#..##..#', '###..#..###..#.#', '.##.###...#.#.##', '##...##.#..##.##', '.#..###.#..##..#', '.###.#...##..#.#',
  '.#..###.#..##..#', '.###..#.###...##', '#..##.#.#.##...#', '.###.#...##..#.#', '#.#..##.#..#...#', '.##..##.##.#...#',
  '#.#..##.#..#...#', '.##.###...#.#.##', '.###..#.###...##', '.#..###.#..##..#', '##...##.#..##.##', '.###.#...##..#.#',
  '#..#.##....#.###', '#..#.##....#.###',
];
/** solid cells (index row·2 + col) at time t */
export function bandPattern(t: number) {
  const k = Math.max(0, Math.floor((t - TICK.t0) / TICK.d) + 2) % PATTERNS.length;
  return PATTERNS[k];
}
export function bandCells(t: number) {
  const p = bandPattern(t), out: { x: number; y: number; w: number; h: number; solid: boolean }[] = [];
  for (const [y0, h] of BANDS.groups) {
    const ch = h / 8;
    for (let i = 0; i < 16; i++) out.push({ x: BANDS.x + (i & 1) * BANDS.cw, y: y0 + (i >> 1) * ch, w: BANDS.cw, h: ch, solid: p[i] === '#' });
  }
  return out;
}

