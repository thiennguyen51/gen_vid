/* notif-receipt-ngang — "Contectual video 15s · Không phí ẩn" 0 – 9 s (1920×1080, 25 fps reads), made general:
   Phase A: the notification shots one after another, 1.45 s each (the source's 3 shots in 4.36 s): the shot's picture /
   clip, and its iOS notification pops in top-left (scale 0 → 1 about (843, 465), quart out 0.31 s, fades in over 0.08 s)
   0.03 s into the first shot, 0.5 s into the others, and is cut with the shot.
   Phase B (the last shot, from the cut = number of shots × 1.45 s; below, times are the source's: phase B starts at
   4.36 s — `phaseB` maps the scene time onto them; footage zooms out ×1.98 → 1 — expo, halves every frame — then creeps
   in 1.56 %/s):
   a white receipt card appears at 4.38 s; each line types its label then its bold value behind a "|" caret
   (line 1 4.36 s, 2 5.68 s, 3 6.49 s). The text block starts centred on one line and slides up 47.5 px to its 3-line
   layout as line 2 starts (5.61 s, cubic out 0.2 s). The "!" line (36 px, others 34) pulses dark magenta 3× (0.4 s
   each) and grows ×1.226 at 6.96 s (cubic out 0.24 s) while the lines above / below move 8 px away.
   At 8.32 s the card squashes to ×0.955 and bursts into blobs (8.36 – 8.56 s).
   Also here: easings fitted on the source frames, text markup + measurement, seeded noise, the footage clock. Pure
   functions — the Design (Scene.tsx) and Render (canvas.ts) versions both use them. */
import { FD, FS } from '../../scenes/_kit/canvas';
import { clamp, lerp, mix } from '../../scenes/_kit/anim';
import { parseShots } from '../../scenes/_kit/types';

/* ---------- easings (fitted on 25 fps reads) ---------- */
export const quartOut = (p: number) => 1 - Math.pow(1 - clamp(p), 4);
export const cubicOut = (p: number) => 1 - Math.pow(1 - clamp(p), 3);
export const ease = (f: (p: number) => number, t: number, t0: number, d: number) => f(clamp((t - t0) / d));

/* ---------- seeded noise (same numbers in both versions) ---------- */
export function hash(n: number) {
  n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967296;
}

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

export const RC = {
  W: 1920, H: 1080, cut: 4.36, duration: 9,
  logo: { x: 64, y: 925, w: 95, h: 95 * 235 / 253 },        // white "momo" (x 64 – 158, y 925 – 1013)
  // footage B: ×(1 + .98·2^(−(t − 4.36)/.04)) · (1 + .0156 (t − 4.8)) about (1040, 540) — fitted on 4.36 – 4.64 / 8.4 s
  zoomB: { cx: 1040, cy: 540, k: .98, t0: 4.36, half: .04, creep: .0156, ref: 4.8 },
  notif: {
    x: 192, y: 152, w: 652, h: 190, r: 28,
    fill: [[0, .81], [1, .51]] as [number, number][],          // white over the footage, alpha down the card
    border: 'rgba(255,255,255,.75)', borderW: 2,
    icon: { dx: 40, dy: 40, size: 110 },
    text: { x: 367, base: [234, 288], size: 40.6, color: '#313131' },
    shot: 4.36 / 3, popFirst: .03, popNext: .5,                   // shot length; the notification pops this far into it
    pop: { ax: 843, ay: 465, d: .31, fade: .08 },
  },
  card: {
    x: 114, y: 152, w: 729, h: 206, r: 34, show: 4.38,
    fill: [[0, 255], [.25, 251], [.5, 242], [.75, 230], [1, 216]] as [number, number][],   // grey levels down the card
    border: 'rgba(255,255,255,.9)', borderW: 2,
  },
  text: {
    x: 150, size: 34, emSize: 36, grow: 1.226, ink: '#333333', flash: '#8B005B', emGap: .45,   // the "!" line sets its value closer
    mid: 259.5, lh: 47.5, cap: .38,                             // cap centre of the middle line; baseline = cap centre + .38 size
    // per line: label start, label duration, value start, value duration (s)
    typing: [[4.364, .232, 4.6, .12], [5.68, .307, 5.92, .14], [6.487, .29, 6.72, .16]],
    lineGap: .81,                                                // lines after the 3rd
    settle: -.07, settleD: .2,                                   // block → full layout, relative to line 2's start
    pulses: [.4, 1.32, 2.285], pulseD: .4, growAt: 1.28, growD: .24,   // relative to the "!" line's start
  },
  burst: { squash: 8.32, at: 8.36, d: .2, cell: 17 },
};

/* ---------- footage B zoom ---------- */
export function zoomB(t: number) {
  const z = RC.zoomB, s = (1 + z.k * Math.pow(2, -(t - z.t0) / z.half)) * (1 + z.creep * (t - z.ref));
  return { s: Math.max(1, s), cx: z.cx, cy: z.cy };
}

/* ---------- timeline: notification shots, then the last shot (phase B) ---------- */
export const shotsOf = (v: { notifs: string }) => parseShots(v.notifs);
/** end of the notification shots = start of the last shot */
export const cutOf = (v: { notifs: string }) => shotsOf(v).length * RC.notif.shot;
export const durationOf = (v: { notifs: string }) => cutOf(v) + RC.duration - RC.cut;
/** scene time in phase B → the source's time (phase B starts at RC.cut there) */
export const phaseB = (t: number, cut: number) => t - cut + RC.cut;
/** the notification shot playing at t (null in phase B): its index and start */
export function shotAt(t: number, n: number) {
  const i = Math.floor(t / RC.notif.shot);
  return t < 0 || i >= n ? null : { i, t0: i * RC.notif.shot };
}

/* ---------- phase A notification ---------- */
/** pop of shot i's notification at t (t0: start of the shot) */
export function notifFrame(t: number, i: number, t0: number) {
  const N = RC.notif, at = t0 + (i ? N.popNext : N.popFirst);
  if (t < at) return null;
  const s = ease(quartOut, t, at, N.pop.d), a = clamp((t - at) / N.pop.fade);
  return s <= 0 || a <= 0 ? null : { s, a };
}
export const notifLines = (text: string) => linesOf(text).slice(0, 2).map((l, i) => {
  const N = RC.notif.text;
  let x = N.x;
  const runs = parseRuns(l).map(r => { const p: Placed = { ...r, x, size: N.size, weight: r.bold ? 700 : 400 }; x += textW(r.text, 'S', N.size, p.weight); return p; });
  return { base: N.base[i] ?? N.base[0] + i * 54, runs, end: x };
});
/** the source's place (192, 152) px as fractions of the room left (card 652 × 190) */
export const NOTIF_AT = { x: +(192 / (1920 - 652)).toFixed(4), y: +(152 / (1080 - 190)).toFixed(4) };
/** The card grows right for longer text (keeps ≥ 40 px after the text). Laid out top-left as the source (x, y, lines),
    then moved by (dx, dy) to (px, py): fractions 0 – 1 of the room left in the frame (0 = left / top edge, 1 = right /
    bottom edge, so the card always stays inside; the source's (192, 152) px by default = NOTIF_AT). The pop anchor
    (ax, ay, before the move) is the source's (below the right end), mirrored to the left end when the card's centre is in
    the right half of the frame, and above the card when it is in the bottom half. */
export function notifBox(text: string, px: number = NOTIF_AT.x, py: number = NOTIF_AT.y) {
  const N = RC.notif, lines = notifLines(text), end = Math.max(0, ...lines.map(l => l.end));
  const w = Math.max(N.w, end + 40 - N.x), h = N.h, X = clamp(px) * (RC.W - w), Y = clamp(py) * (RC.H - h);
  const axR = N.pop.ax + w - N.w, ayB = N.pop.ay;                       // source anchor: right end, below the card
  const ax = X + w / 2 > RC.W / 2 ? N.x + (N.x + w - axR) : axR;
  const ay = Y + h / 2 > RC.H / 2 ? N.y - (ayB - N.y - h) : ayB;
  return { x: N.x, y: N.y, w, h, dx: X - N.x, dy: Y - N.y, ax, ay, lines };
}

/* ---------- phase B receipt ---------- */
type RLine = { label: string; value: string; em: boolean };
export function receiptLines(text: string): RLine[] {
  return linesOf(text).map(l => {
    const em = l.trimStart().startsWith('!'), runs = parseRuns(em ? l.trimStart().slice(1) : l), i = runs.findIndex(r => r.mark);
    const join = (rs: typeof runs) => rs.map(r => r.text).join('');
    return i < 0 ? { label: join(runs), value: '', em } : { label: join(runs.slice(0, i)), value: join(runs.slice(i)), em };
  });
}
const timing = (i: number) => {
  const T = RC.text.typing;
  if (i < T.length) return T[i];
  const [s, dl, v, dv] = T[T.length - 1], k = RC.text.lineGap * (i - T.length + 1);
  return [s + k, dl, v + k, dv];
};
const chars = (s: string) => Array.from(s);
const typed = (s: string, t: number, t0: number, d: number) => { const c = chars(s); return c.slice(0, clamp(Math.round((t - t0) / d * c.length), 0, c.length)).join(''); };
/** pulse 0..1..0 over d (raised cosine) */
const pulse = (t: number, c: number, d: number) => Math.abs(t - c) >= d / 2 ? 0 : .5 + .5 * Math.cos(2 * Math.PI * (t - c) / d);

/** the "|" caret after typed text, until it is done */
const caret = (typedText: string, done: boolean) => done || !typedText ? '' : '|';
/** lines above / below the "!" line move away from it as it grows */
const emShift = (i: number, emI: number, dSize: number) => emI >= 0 && i !== emI ? Math.sign(i - emI) * dSize : 0;
/** x of a line's value: after its label, plus one space if the label ends with one (narrower on the "!" line) */
function valueX(l: RLine, size: number) {
  const X = RC.text, lab0 = l.label.trimEnd(), space = l.em ? X.emGap : 1;
  const gap = l.label.length > lab0.length ? space * textW(' ', 'S', size, 400) : 0;
  return X.x + textW(lab0, 'S', size, 400) + gap;
}

export type Glyphs = { text: string; x: number; size: number; weight: number; color: string; base: number };
export function receiptFrame(text: string, t: number, flash: string = RC.text.flash) {
  const X = RC.text, lines = receiptLines(text), n = lines.length, out: Glyphs[] = [];
  const emI = lines.findIndex(l => l.em), emT = emI >= 0 ? timing(emI)[0] : Infinity;
  const settle = n > 1 ? ease(cubicOut, t, timing(1)[0] + X.settle, X.settleD) : 0;
  const grow = ease(cubicOut, t, emT + X.growAt, X.growD), emSize = X.emSize * (1 + (X.grow - 1) * grow), dSize = emSize - X.emSize;
  const k = X.pulses.reduce((m, c) => Math.max(m, pulse(t, emT + c, X.pulseD)), 0);
  lines.forEach((l, i) => {
    const [s, dl, v, dv] = timing(i);
    if (t < s) return;
    const size = l.em ? emSize : X.size;
    // cap centre: single-line layout until line 2 starts, then the n-line layout; lines after line 1 ride in with the block
    const full = X.mid + (i - (n - 1) / 2) * X.lh + emShift(i, emI, dSize);
    const cc = i === 0 ? lerp(X.mid, full, settle) : full + (1 - settle) * X.lh;
    const base = cc + X.cap * size, color = l.em ? mix(X.ink, flash, k) : X.ink;
    const lab = typed(l.label.trimEnd(), t, s, dl);
    out.push({ text: lab + caret(lab, t >= s + dl), x: X.x, size, weight: 400, color, base });
    if (l.value && t >= v) {
      const val = typed(l.value, t, v, dv);
      out.push({ text: val + caret(val, t >= v + dv), x: valueX(l, size), size, weight: 700, color, base });
    }
  });
  return out;
}

/* ---------- burst ---------- */
const C = RC.card, B = RC.burst, CX = C.x + C.w / 2, CY = C.y + C.h / 2;
/** card scale (squash before the burst) and, during the burst, the blobs the card is clipped to (null = whole card).
    Blob i lives until q = th_i^2.2 (th uniform): about half the card is gone at 8.40 s, a fifth left at 8.48 s,
    nothing at 8.56 s (white-pixel counts of the source); the pieces spread ×1.35 sideways, ×1.9 up / down. */
export function burstFrame(t: number) {
  if (t < B.squash) return { s: 1, blobs: null as null | [number, number, number][] };
  const s = lerp(1, .955, clamp((t - B.squash) / (B.at - B.squash)));
  if (t < B.at) return { s, blobs: null };
  const q = (t - B.at) / B.d;                                  // 0 → 1
  if (q >= 1) return null;
  const e = 1 - Math.pow(1 - q, 3), blobs: [number, number, number][] = [], R = B.cell * .62;
  const nx = Math.ceil(C.w / B.cell), ny = Math.ceil(C.h / B.cell);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const id = j * 97 + i, life = Math.pow(hash(id * 3 + 1), 2.2);
    const r = R * (1 + .5 * hash(id * 3 + 2)) * clamp((life - q) / .08);
    if (r <= .5) continue;
    const x0 = C.x + (i + .5) * B.cell, y0 = C.y + (j + .5) * B.cell, a = hash(id * 7 + 5) * Math.PI * 2, m = 45 * hash(id * 7 + 6) * e;
    blobs.push([CX + (x0 - CX) * (1 + .35 * e) + Math.cos(a) * m, CY + (y0 - CY) * (1 + .9 * e) + Math.sin(a) * m, r]);
  }
  return { s: s * (1 + .1 * e), blobs };
}
export const blobsD = (b: [number, number, number][]) => b.map(([x, y, r]) => `M${(x + r).toFixed(1)} ${y.toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(x - r).toFixed(1)} ${y.toFixed(1)}A${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(x + r).toFixed(1)} ${y.toFixed(1)}Z`).join('');
export const CARD_C = { x: CX, y: CY };
