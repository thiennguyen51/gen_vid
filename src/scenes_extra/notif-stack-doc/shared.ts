/* notif-stack-doc — iOS SMS notifications dropping in and stacking over footage (9x16 "Gamer Context" clip, 0 – 4.36 s).
   Measured at 25 fps on the source (px of the 1080×1920 frame, unzoomed: the whole overlay zooms ×(1 + .0087 t) about
   the frame centre, the footage ×(1 + .0057 t) — fitted on 0 / 1 / 2 / 4.32 s).
   Card 1 drops 85 px (expo out, halves every frame) while fading in (0 – 0.4 s); card 2 drops 85 px at 0.68 s and
   pushes card 1 down 52 px (0.68 – 1 s, soft start); card 3: the stack slides down first (expo in-out, 0.5 s, the oldest card
   0.08 s ahead), card 3 pops in place at 1.56 s. 1.2 s after a card lands, its {…} amount blinks pink 3× (4 frames on,
   4 off). Newest card opaque white, the one before ~.93, older ones ~.8 (white over the footage, lighter at the bottom).
   Also here: easings fitted on the source frames, text markup + measurement, the footage clock. Pure functions — the
   Design (Scene.tsx) and Render (canvas.ts) versions both use them. */
import { FD, FS } from '../../scenes/_kit/canvas';
import { clamp, cubicBezier } from '../../scenes/_kit/anim';

/* ---------- easings (fitted on 25 fps reads) ---------- */
/** AE "expo" ease-out: the remaining distance halves every d/10 s (d = 0.4 s: every frame at 25 fps) */
export function expoOut(p: number) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 - Math.pow(2, -10 * p);
}
export function expoInOut(p: number) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return p < .5 ? Math.pow(2, 20 * p - 10) / 2 : 1 - Math.pow(2, -20 * p + 10) / 2;
}
export const ease = (f: (p: number) => number, t: number, t0: number, d: number) => f(clamp((t - t0) / d));
/** card 1 of the stack fades in on this curve (0 – 0.4 s) */
export const fadeCurve = cubicBezier(.05, 0, .75, 1.1);

/* ---------- text ---------- */
export type Fam = 'S' | 'D';
export const fontOf = (fam: Fam, size: number, weight = 400) => `${weight} ${size}px ${fam === 'D' ? FD : FS}`;
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function textW(text: string, fam: Fam, size: number, weight = 400) { mctx!.font = fontOf(fam, size, weight); return mctx!.measureText(text).width; }
/** CSS line box with line-height = ascent + descent: the baseline sits `asc` below its top */
export function lineBox(fam: Fam, size: number, weight = 400) {
  mctx!.font = fontOf(fam, size, weight);
  const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/** Markup in the text fields: *…* = highlighted (bold, accent colour), {…} = highlighted and blinking. */
export type Run = { text: string; bold: boolean; mark: 0 | 1 | 2 };
const isSpace = (c: string | undefined) => c !== undefined && /\s/.test(c);
/** end (past the closing star) of a *…* run opening at i, or -1. A marker * must touch its text on the inside and not
    sit in a run of stars ("TK ****1234" stays plain); the text holds no star. */
function starEnd(line: string, i: number) {
  if (line[i] !== '*' || line[i - 1] === '*') return -1;
  const first = line[i + 1];
  if (first === undefined || first === '*' || isSpace(first)) return -1;
  const j = line.indexOf('*', i + 2);
  return j < 0 || isSpace(line[j - 1]) || line[j + 1] === '*' ? -1 : j + 1;
}
/** end (past the "}") of a non-empty {…} run opening at i, or -1 */
function braceEnd(line: string, i: number) {
  if (line[i] !== '{') return -1;
  const j = line.indexOf('}', i + 1);
  return j > i + 1 ? j + 1 : -1;
}
export function parseRuns(line: string): Run[] {
  const runs: Run[] = [];
  let last = 0, i = 0;
  while (i < line.length) {
    const star = starEnd(line, i), end = star >= 0 ? star : braceEnd(line, i);
    if (end < 0) {
      i++;
      continue;
    }
    if (i > last) runs.push({ text: line.slice(last, i), bold: false, mark: 0 });
    runs.push({ text: line.slice(i + 1, end - 1), bold: true, mark: star >= 0 ? 1 : 2 });
    last = end;
    i = end;
  }
  if (last < line.length) runs.push({ text: line.slice(last), bold: false, mark: 0 });
  return runs.filter(r => r.text);
}
export const linesOf = (s: string) => s.split('\n').map(l => l.trimEnd()).filter(l => l.trim());
/** blocks separated by a blank line */
export const blocksOf = (s: string) => s.split(/\n\s*\n/).map(linesOf).filter(b => b.length);

/** A run placed on a line: x of its origin, its font. */
export type Placed = Run & { x: number; size: number; weight: number };
export function placeRuns(runs: Run[], x: number, fam: Fam, size: number, boldWeight = 700): Placed[] {
  const out: Placed[] = [];
  for (const r of runs) {
    const weight = r.bold ? boldWeight : 400;
    out.push({ ...r, x, size, weight });
    x += textW(r.text, fam, size, weight);
  }
  return out;
}

/* ---------- footage: a still, or a clip seeked to the scene time ---------- */
export type Zoom = { s: number; cx: number; cy: number };
/** clip time for scene time t (the clip starts at t0); held on its last frame */
export function clipTime(v: { duration: number } | null, t: number, t0 = 0) {
  const d = v && isFinite(v.duration) ? v.duration : Infinity;
  return Math.max(0, Math.min(t - t0, d - .04));
}

/* ---------- the stack ---------- */
export const ST = {
  W: 1080, H: 1920,
  zoom: { cx: 540, cy: 960, group: .0087, bg: .0057 },       // scale per second
  card: { x: 132, w: 816, h: 223, r: 51 },                    // card 1 at 0.4 s: x 131 – 948, y 761 – 985
  icon: { dx: 49, dy: 43, size: 140 },                         // x 180 – 320, y 805 – 944
  text: { dx: 221, mid: 123, lh: 38, size: 28.5, color: '#52434B' },   // baselines 847 / 885 / 923, ink from x 353
  slotOne: 762, slots: [653, 813, 926],                       // card tops: alone · newest, 2nd, 3rd (older: tucked behind the 3rd)
  drop: 85,
  arrive: [.04, .68, 1.56], gap: .88, tail: 2.8,              // 4.36 s cut = last arrival + 2.8
  blink: { after: 1.18, on: .16, n: 3 },
  // white fill alpha down the card (fraction of its height) — newest / previous / older
  fills: [
    [[0, 1], [1, 1]],
    [[0, .9], [.2, .91], [.3, .95], [.45, .962], [1, .965]],
    [[0, .72], [.17, .76], [.31, .8], [.45, .84], [.65, .86], [.85, .88], [1, .885]],
  ] as [number, number][][],
  border: 'rgba(255,255,255,.9)', borderW: 2,
  // the card above darkens the one under it (not the footage, not its icon / text): box-shadow 0 37px 20px under the
  // lower card's content, clipped to it — darkness .2 right under the edge, half at +37 px (read at 1.2 s, x 700)
  shadow: { oy: 37, blur: 20, color: 'rgba(0,0,0,.24)' },
};

export const arrivals = (n: number) => Array.from({ length: n }, (_, i) => i < ST.arrive.length ? ST.arrive[i] : ST.arrive[ST.arrive.length - 1] + ST.gap * (i - ST.arrive.length + 1));
export const stackDuration = (n: number) => { const A = arrivals(Math.max(1, n)); return +(A[A.length - 1] + ST.tail).toFixed(2); };
export const groupZoom = (t: number) => ({ s: 1 + ST.zoom.group * t, cx: ST.zoom.cx, cy: ST.zoom.cy });
export const bgZoom = (t: number) => ({ s: 1 + ST.zoom.bg * t, cx: ST.zoom.cx, cy: ST.zoom.cy });

const push2 = cubicBezier(.35, .1, .1, 1);
const slot = (n: number, d: number) => n === 1 ? ST.slotOne : ST.slots[Math.min(d, ST.slots.length - 1)];

export type StackLine = { base: number; runs: Placed[] };
export type StackCard = { i: number; x: number; y: number; a: number; fill: [number, number][]; lines: StackLine[]; blink: boolean };

/** cards at time t, oldest first (drawing order) */
export function stackFrame(messages: string, t: number): StackCard[] {
  const blocks = blocksOf(messages), N = blocks.length, A = arrivals(N), cards: StackCard[] = [];
  const C = ST.card, T = ST.text;
  blocks.forEach((lines, i) => {
    const t0 = i === 0 ? A[0] - .04 : A[i];                     // card 1 starts fading a frame before it moves
    if (t < t0) return;
    let y = i === 0 ? ST.slotOne : ST.slots[0], a = i === 0 ? clamp(fadeCurve(clamp((t - t0) / .4))) : 1;
    if (i < 2) y -= ST.drop * (1 - ease(expoOut, t, A[i], .4));  // drops in (cards 1 and 2)
    for (let k = i + 1; k < N; k++) {                           // pushed down by every later card
      const d = k - 1 - i, dy = slot(k + 1, d + 1) - slot(k, d);
      const e = k === 1 ? push2(clamp((t - A[1]) / .32))          // card 2: card 1 follows, soft start (0.68 – 1 s)
        : ease(expoInOut, t, A[k] - .04 - .08 * d - .25, .5);      // later cards: the stack slides first, oldest ahead
      y += dy * e;
      if (d + 1 >= ST.slots.length) a *= 1 - e;                  // a 4th card and older tuck away
    }
    if (a <= 0) return;
    const B = A[i] + ST.blink.after - (i === 0 ? .04 : 0), bt = t - B;
    const blink = bt >= 0 && bt < ST.blink.on * 2 * ST.blink.n && Math.floor(bt / ST.blink.on) % 2 === 0;
    const mid = T.mid + y, n = lines.length;
    cards.push({
      i, x: C.x, y, a, blink,
      fill: ST.fills[Math.min(2, N - 1 - i)],
      lines: lines.map((l, j) => ({ base: mid + (j - (n - 1) / 2) * T.lh, runs: placeRuns(parseRuns(l), C.x + T.dx, 'S', T.size) })),
    });
  });
  return cards;
}
