/* notif-caption-ngang — "16x9_1.9 Toàn quyền kiểm soát" 0 – 4.12 s (1920×1080, 25 fps reads); the same frame and pieces
   are in "1.11 Chặn giao dịch bất thường" 6 – 9 s (MoMo icon, "An toàn Bảo mật" badge next to the logo).
   Frame: pale pink background with waves (cropped from the source, logo removed), footage inside the MoMo notched card,
   "3 Bands" strip on its right edge (cells change at 0.2 / 0.4 / 0.6 s, then every 0.56 s), logo bottom-left.
   Notification: scale 0 → 1 about (886, 453), near its bottom-right corner (expo out 0.49 s from 0.017 s).
   Caption 1 (0.6 s): the first word's first 2 letters rise 96 px behind a mask (quart out 0.28 s) 93 px right of their
   place; at 0.86 s they slide home while the other letters pop in one per frame from +98 px; the rest of the line
   rises 47 px from 1.1 s (cubic out 0.44 s) turning hot pink → white (linear 0.24 s). Caption 2 replaces it at the
   2.16 s cut: each line rises the same way, 0.08 s apart.
   Also here: easings fitted on the source frames, text markup + measurement, the footage clock. Pure functions — the
   Design (Scene.tsx) and Render (canvas.ts) versions both use them. */
import { FD, FS } from '../../scenes/_kit/canvas';
import { clamp, cubicBezier, mix } from '../../scenes/_kit/anim';
import type { Notched } from '../../scenes/_momo/layout';

/* ---------- easings (fitted on 25 fps reads) ---------- */
/** AE "expo" ease-out: the remaining distance halves every d/10 s (d = 0.4 s: every frame at 25 fps) */
export function expoOut(p: number) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return 1 - Math.pow(2, -10 * p);
}
export const quartOut = (p: number) => 1 - Math.pow(1 - clamp(p), 4);
export const cubicOut = (p: number) => 1 - Math.pow(1 - clamp(p), 3);
export const ease = (f: (p: number) => number, t: number, t0: number, d: number) => f(clamp((t - t0) / d));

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

/** A run placed on a line: x of its origin, its font. */
export type Placed = Run & { x: number; size: number; weight: number };

/* ---------- footage: a still, or a clip seeked to the scene time ---------- */
export type Zoom = { s: number; cx: number; cy: number };
/** clip time for scene time t (the clip starts at t0); held on its last frame */
export function clipTime(v: { duration: number } | null, t: number, t0 = 0) {
  const d = v && isFinite(v.duration) ? v.duration : Infinity;
  return Math.max(0, Math.min(t - t0, d - .04));
}

export const CP = {
  W: 1920, H: 1080, duration: 4.12, cut: 2.16,
  frame: { x0: 63.5, y0: 64.5, x1: 1857.5, y1: 1014.5, tl: [83.5, 80.5], tr: [94.5, 88.5], bl: [119.5, 117.5] } as Notched,
  frameR: 10,
  logo: { x: 64, y: 925, w: 95, h: 95 * 235 / 253 },          // magenta "momo" x 64 – 158, y 925 – 1013
  badge: { x: 198, y: 921, h: 92, notchPad: 25 },             // "An toàn Bảo mật" (1.11): the notch widens to badge + 25 px
  bands: { x: 1804, y: 67, first: .2, steps: [.2, .2, .16] },
  cap: { x: 208, size: 45, base: 183, lh: 56, pink: '#EA3C95', white: '#FFFFFF' },
  notif: {
    x: 450, y: 318, w: 446, h: 135, r: 27,
    fill: [[0, .93], [1, .52]] as [number, number][],
    border: 'rgba(255,255,255,.85)', borderW: 2,
    icon: { dx: 40, dy: 37, size: 66 },
    text: { x: 576.7, base: 365, lh: 32, size: 26.2, color: '#8C7581', bold: '#6F5662' },
    pop: { ax: 886, ay: 453, t0: .017, d: .49, fade: .01 },          // no fade: full opacity from its first frame
  },
  word: { t0: .6, rise: 96, riseD: .28, dx0: 93, slide0: .86, slide0D: .38, dx: 98, pop0: .88, popStep: .04, popD: .36 },
  line: { rise: 47, riseD: .44, lead: .02, colorD: .24, rest: 1.12, stagger: .08 },
};

/* ---------- notification ---------- */
export function notifPop(t: number) {
  const P = CP.notif.pop;
  if (t < P.t0) return null;
  return { s: ease(expoOut, t, P.t0, P.d), a: clamp((t - P.t0) / P.fade) };
}
export const notifLines = (text: string) => linesOf(text).map((l, i) => {
  const N = CP.notif.text;
  let x = N.x;
  const runs = parseRuns(l).map(r => { const p: Placed = { ...r, x, size: N.size, weight: r.bold ? 700 : 400 }; x += textW(r.text, 'S', N.size, p.weight); return p; });
  return { base: N.base + i * N.lh, runs, end: x };
});
/** the card grows right / down for longer text (31 px right padding, as the default text in the source; 3 lines per 135 px);
    the pop anchor keeps its place relative to the bottom-right corner */
export function notifBox(text: string) {
  const N = CP.notif, lines = notifLines(text), end = Math.max(0, ...lines.map(l => l.end));
  const w = Math.max(N.w, end + 31 - N.x), h = N.h + Math.max(0, lines.length - 3) * N.text.lh;
  return { x: N.x, y: N.y, w, h, ax: N.pop.ax + w - N.w, ay: N.pop.ay + h - N.h, lines };
}

/* ---------- bands: tick count at t (0 before the first change) ---------- */
export function bandTick(t: number) {
  const B = CP.bands, P = B.steps.reduce((a, b) => a + b, 0);
  if (t < B.first) return 0;
  const m = Math.floor((t - B.first) / P);
  let r = t - B.first - m * P, k = 1;
  for (const s of B.steps) {
    if (r < s) break;
    r -= s;
    k++;
  }
  return m * B.steps.length + Math.min(k, B.steps.length);
}

/* ---------- caption ---------- */
export type CapGlyph = { text: string; x: number; base: number; color: string; clipBottom?: number };
const slideNew = cubicBezier(.25, .2, .2, 1), slideFirst = cubicBezier(.35, .4, .15, 1);
const chars = (s: string) => Array.from(s);
/** one line rising in, hot pink → white (t0 = its first frame) */
function riseLine(text: string, x: number, base: number, t: number, t0: number): CapGlyph | null {
  const L = CP.line, C = CP.cap;
  if (t < t0) return null;
  const dy = L.rise * (1 - ease(cubicOut, t, t0 - L.lead, L.riseD));
  return { text, x, base: base + dy, color: mix(C.pink, C.white, clamp((t - t0) / L.colorD)) };
}

export function captionFrame(cap1: string, cap2: string, t: number): CapGlyph[] {
  const C = CP.cap, W = CP.word, L = CP.line, out: CapGlyph[] = [];
  const push = (g: CapGlyph | null) => { if (g) out.push(g); };
  if (t < CP.cut) {
    linesOf(cap1).forEach((line, i) => {
      const base = C.base + i * C.lh;
      if (i > 0) { push(riseLine(line, C.x, base, t, L.rest + L.stagger * i)); return; }
      const sp = line.search(/\s/), word = sp < 0 ? line : line.slice(0, sp), rest = sp < 0 ? '' : line.slice(sp);
      if (t >= W.t0) {
        const rise = W.rise * (1 - ease(quartOut, t, W.t0, W.riseD)), cs = chars(word);
        let x = C.x;
        cs.forEach((ch, k) => {
          const w = textW(ch, 'D', C.size);
          if (k < 2) {
            const dx = W.dx0 * (1 - slideFirst(clamp((t - W.slide0) / W.slide0D)));
            out.push({ text: ch, x: x + dx, base: base + rise, color: C.white, clipBottom: base + 9 });
          } else {
            const at = W.pop0 + W.popStep * (k - 2);
            if (t >= at) out.push({ text: ch, x: x + W.dx * (1 - slideNew(clamp((t - at) / W.popD))), base, color: C.white });
          }
          x += w;
        });
        if (rest) push(riseLine(rest, x, base, t, L.rest));
      }
    });
  } else {
    linesOf(cap2).forEach((line, i) => push(riseLine(line, C.x, C.base + i * C.lh, t, CP.cut + L.stagger * i)));
  }
  return out;
}

/** frame notch for the logo (+ badge) */
export function frameSpec(badgeW: number): Notched {
  const F = CP.frame, B = CP.badge;
  return badgeW > 0 ? { ...F, bl: [B.x + badgeW + B.notchPad - F.x0, F.bl[1]] } : F;
}
