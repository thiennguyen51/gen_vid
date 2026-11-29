/* MoMo caption card ("callout"), dọc: a white card with the pink "3 Bands" bar on its left and bold lines of text, over
   footage. Measured on Post 2.mp4 (1080×1920, 9.6–21.6 s). Layout and motion, shared by the Design (Scene.tsx) and
   Render (canvas.ts) versions.

   Text syntax (every text field): one row per line; the parts between * are pink, e.g.
     "Xây *\"bức tường xanh\"*"   →  Xây (ink) + "bức tường xanh" (pink).   Captions are separated by a blank line. */
import { FS } from '../../scenes/_kit/canvas';
import { clamp, cubicBezier, lerp, mix, ph } from '../../scenes/_kit/anim';

/* ---------- rich text ---------- */
export type Run = { text: string; pink: boolean };
/** "*" toggles pink; a line without "*" is all ink */
export function parseRich(line: string): Run[] {
  const out: Run[] = [];
  line.split('*').forEach((s, i) => { if (s) out.push({ text: s, pink: i % 2 === 1 }); });
  return out;
}
export const rowsOf = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);
/** captions: groups of rows separated by blank lines */
export const captionsOf = (s: string) => s.split(/\n\s*\n/).map(rowsOf).filter(c => c.length);
/** "0.07, 2.28 5.11" → [0.07, 2.28, 5.11] */
export const timesOf = (s: string) => (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

/* ---------- measuring (Momo Trust Sans, any weight) ---------- */
export const sansFont = (size: number, weight: number) => `${weight} ${size}px ${FS}`;
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, size: number, weight: number) { mctx!.font = sansFont(size, weight); return mctx!.measureText(text).width; }
/** CSS line box with line-height = ascent + descent: the baseline is `asc` below its top */
export function lineBox(size: number, weight: number) {
  mctx!.font = sansFont(size, weight); const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/* ---------- card spec (px of the frame) ---------- */
export type CardSpec = {
  W: number; H: number;
  /** anchor x: the card's left edge (anchor 'left') or right edge ('right'); top edge y */
  x: number; anchor: 'left' | 'right'; y: number; r: number;
  /** text column: x from the card's left edge; right padding after the widest row */
  textDx: number; padR: number;
  /** bold rows: size / weight / row pitch; first baseline below the card top; last baseline → card bottom */
  size: number; weight: number; lh: number; base0: number; padB: number;
  /** regular rows after the bold ones: gap = last bold baseline → first regular baseline */
  sub: { size: number; weight: number; lh: number; gap: number };
  capH: number;
  /** bar: x from the card's left edge, cell size (2 columns), extra height over the text block (cap top → last baseline) */
  bar: { dx: number; cw: number; ch: number; ext: number };
  waves: boolean;
};

/** Post 2 (dọc): card from x 123 to the text + 54 (ink), top 239, 191 tall for 2 rows (baselines 326, 379), radius 10,
    no shadow. Bar 31×120 (2×8 cells of 15.5×15) at x 166, centred on the text; Sans 700 44 px (caps 33), ink from x 230.
    (Card 4 of the clip is ~40 px wider than its text: hand-sized there.) */
export const DOC: CardSpec = {
  W: 1080, H: 1920, x: 123, anchor: 'left', y: 239, r: 10,
  textDx: 105, padR: 51,
  size: 44, weight: 700, lh: 53, base0: 87, padB: 51,
  sub: { size: 44, weight: 400, lh: 53, gap: 53 },
  capH: 33,
  bar: { dx: 43, cw: 15.5, ch: 15, ext: 33 },
  waves: false,
};

/* ---------- card geometry for a set of rows ---------- */
export type RunBox = Run & { x: number };
export type Row = { i: number; base: number; size: number; weight: number; runs: RunBox[]; w: number };
export type CardGeom = {
  x: number; y: number; w: number; h: number; r: number;
  bar: { x: number; y: number; cw: number; ch: number; rows: number };
  rows: Row[];
  textX: number;
};

function rowOf(line: string, i: number, x: number, base: number, size: number, weight: number): Row {
  let cx = x;
  const runs = parseRich(line).map(r => { const b = { ...r, x: cx }; cx += measure(r.text, size, weight); return b; });
  return { i, base, size, weight, runs, w: cx - x };
}

/** bold rows `head` then regular rows `sub` */
export function cardGeom(S: CardSpec, head: string[], sub: string[] = []): CardGeom {
  const nh = Math.max(1, head.length), y = S.y;
  const lastHead = y + S.base0 + (nh - 1) * S.lh;
  const lastBase = sub.length ? lastHead + S.sub.gap + (sub.length - 1) * S.sub.lh : lastHead;
  const h = lastBase - y + S.padB;
  // widths first (the x of a right-anchored card depends on them)
  const widths = [...head.map(l => rowOf(l, 0, 0, 0, S.size, S.weight).w), ...sub.map(l => rowOf(l, 0, 0, 0, S.sub.size, S.sub.weight).w)];
  const w = S.textDx + Math.max(0, ...widths) + S.padR;
  const x = S.anchor === 'left' ? S.x : S.x - w, textX = x + S.textDx;
  const rows = [
    ...head.map((l, i) => rowOf(l, i, textX, y + S.base0 + i * S.lh, S.size, S.weight)),
    ...sub.map((l, j) => rowOf(l, head.length + j, textX, lastHead + S.sub.gap + j * S.sub.lh, S.sub.size, S.sub.weight)),
  ];
  const top = y + S.base0 - S.capH, block = lastBase - top, rowsN = Math.max(2, Math.round((block + S.bar.ext) / S.bar.ch));
  const bh = rowsN * S.bar.ch;
  return { x, y, w, h, r: S.r, bar: { x: x + S.bar.dx, y: top + block / 2 - bh / 2, cw: S.bar.cw, ch: S.bar.ch, rows: rowsN }, rows, textX };
}

/* ---------- colours ---------- */
export const WHITE = '#FFFFFF';   // card fill (also .card in scene.module.css)
/** Post 2: pink text #E83E93, ink #000 (rows 2 of cards 1–2 settle at #1B1417), bar solid #F78FBC */
export const DOC_COLORS = { pink: '#E83E93', ink: '#000000', bar: '#F78FBC' };

/* ---------- bar texture: one cell of /momo/bands.png at (27, 0), 27×26 ---------- */
export const BANDS_URL = '/momo/bands.png';
export const BAND_TEX = { x: 27, y: 0, w: 27, h: 26, imgW: 54, imgH: 947 };
/** CSS background drawing that cell into a cw × ch box */
export const texCss = (cw: number, ch: number) =>
  `url(${BANDS_URL}) -${cw}px 0 / ${BAND_TEX.imgW * cw / BAND_TEX.w}px ${BAND_TEX.imgH * ch / BAND_TEX.h}px no-repeat`;

/* ---------- waves (Card / drawCard with waves on — off on this dọc card): horizontal sine lines on the right ~40 %,
   fading to the left ---------- */
export function wavesD(x0: number, y0: number, w: number, h: number) {
  const f = (v: number) => +v.toFixed(1), step = 12, amp = 5, k = Math.PI * 2 / 150;
  let d = '';
  for (let y = y0 + 6; y < y0 + h; y += step) {
    let s = '';
    for (let x = x0 + w * .5; x <= x0 + w + 1; x += 10) s += `${s ? 'L' : 'M'}${f(x)} ${f(y + Math.sin((x - x0) * k + (y - y0) * .05) * amp)} `;
    d += s;
  }
  return d;
}
/** fade0 → fade1: fractions of the card width; color / a / lw also in .wave, .wave0, .wave1 (scene.module.css) */
export const WAVE = { color: '#EC78A0', a: .14, lw: 2, fade0: .55, fade1: .85 };

/* ---------- motion ----------
   Motion of the caption card (Post 2.mp4, 24 fps, read frame by frame). Pure functions of t, shared by both versions.
     card in      the first card fades in, 0 → 1 in 0.125 s (3 frames), at the first caption time
     rows in      each row pops in 40 px low and rises: cubic-bezier(.19,.16,0,.94) over 0.38 s; row j starts 2 frames
                  after row j−1; ink parts start pink and turn ink linearly in 0.26 s (pink parts stay pink)
     rows out     before the next caption: rows rise 280 px with an expo-in over 0.346 s, row j 2 frames later, the first
                  one done 0.125 s before the next caption; rows are clipped to the card (top edge) and the bar (left)
     morph        the card width eases to the next caption's: cubic-bezier(.55,.05,.34,1), 0.39 s from 0.22 s before it
     card out     rows slide out left (expo-in 0.33 s, ~text width + 130 px), the first done at `end`; then the card
                  closes from the right to its left edge: cubic-bezier(.71,0,.36,1) 0.393 s from end + 0.086 s
     bar          2×N cells, each solid or "momo" texture, a new pattern every 0.186 s (10.083 s in the source) */
const F = 1 / 24;
export const IN = { d: 40, dur: .38, ease: cubicBezier(.19, .16, 0, .94), stagger: 2 * F, color: .26, fade: .125 };
export const OUT = { d: 280, dur: .346, before: .125 };
export const MORPH = { start: -.22, dur: .39, ease: cubicBezier(.55, .05, .34, 1) };
export const LEAVE = { dur: .33, extra: 130, shrinkAt: .086, shrinkDur: .393, ease: cubicBezier(.71, 0, .36, 1) };
export const BAR = { tick: .186, t0: .483 };
/** expo-in: 2^(10(p − 1)), 0 before the start */
const expoIn = (p: number) => p <= 0 ? 0 : 2 ** (10 * (Math.min(1, p) - 1));

/* ---------- schedule from the config ---------- */
export type Plan = { caps: CardGeom[]; T: number[]; end: number; left: boolean };
/** captions: blank-line separated groups of rows · times: start of each caption (missing ones: +3 s) · end: when the rows
    have left (the card closes right after) */
export function planOf(S: CardSpec, captions: string, times: string, end: string): Plan {
  const rows = captionsOf(captions), ts = timesOf(times), caps = rows.map(r => cardGeom(S, r));
  const T: number[] = [];
  caps.forEach((_, i) => T.push(Math.max(ts[i] ?? (i ? T[i - 1] + 3 : 0), i ? T[i - 1] + .6 : 0)));
  const last = T[T.length - 1] ?? 0, e = timesOf(end)[0];
  return { caps, T, end: Math.max(e !== undefined && isFinite(e) ? e : last + 3, last + .6), left: S.anchor === 'left' };
}
export const durationOf = (p: Plan) => p.end + .6;

/* ---------- one frame ---------- */
export type Piece = { x: number; base: number; size: number; weight: number; text: string; color: string };
export type Frame = {
  alpha: number;
  card: { x: number; y: number; w: number; h: number; r: number } | null;
  bar: CardGeom['bar'] | null;
  /** text clip: bar right edge → card right edge, card top → bottom */
  clip: { x0: number; y0: number; x1: number; y1: number };
  pieces: Piece[];
  tick: number;
};

function rowPieces(r: Row, dx: number, dy: number, inkK: number, C: { pink: string; ink: string }): Piece[] {
  return r.runs.map(u => ({ x: u.x + dx, base: r.base + dy, size: r.size, weight: r.weight, text: u.text, color: u.pink ? C.pink : mix(C.pink, C.ink, inkK) }));
}

export function calloutFrame(p: Plan, t: number, C: { pink: string; ink: string }): Frame {
  const n = p.caps.length, tick = Math.floor((t - BAR.t0) / BAR.tick);
  const none: Frame = { alpha: 0, card: null, bar: null, clip: { x0: 0, y0: 0, x1: 0, y1: 0 }, pieces: [], tick };
  if (!n || t < p.T[0]) return none;
  // current caption (the last one started) and the card width (morphing toward the next one)
  let i = 0;
  while (i + 1 < n && t >= p.T[i + 1]) i++;
  const g = p.caps[i], T = p.T[i], next = p.T[i + 1];
  let w = g.w, h = g.h;
  if (i > 0) { const e = MORPH.ease(ph(t, T + MORPH.start, MORPH.dur)); w = lerp(p.caps[i - 1].w, g.w, e); h = lerp(p.caps[i - 1].h, g.h, e); }
  if (next !== undefined && t >= next + MORPH.start) {
    const e = MORPH.ease(ph(t, next + MORPH.start, MORPH.dur)); w = lerp(g.w, p.caps[i + 1].w, e); h = lerp(g.h, p.caps[i + 1].h, e);
  }
  // final close: from the right edge to the left edge
  w *= 1 - LEAVE.ease(ph(t, p.end + LEAVE.shrinkAt, LEAVE.shrinkDur));
  if (w <= .01) return none;
  const x = p.left ? g.x : g.x + g.w - w;                     // a right-anchored card keeps its right edge
  const card = { x, y: g.y, w, h, r: Math.min(g.r, w / 2) };
  const clip = { x0: g.bar.x + g.bar.cw * 2, y0: g.y, x1: x + w, y1: g.y + h };

  const pieces: Piece[] = [];
  // rows of the current caption
  const textW = Math.max(...g.rows.map(r => r.w));
  g.rows.forEach((r, j) => {
    const s = T + j * IN.stagger;
    if (t < s) return;
    let dy = IN.d * (1 - IN.ease(ph(t, s, IN.dur))), dx = 0;
    if (next !== undefined) {                                   // leaving upward before the next caption
      const e1 = next - OUT.before + j * IN.stagger;
      dy -= OUT.d * expoIn((t - (e1 - OUT.dur)) / OUT.dur);
      if (t >= e1) return;
    } else {                                                    // leaving to the left before the card closes
      const e1 = p.end + j * IN.stagger;
      dx = -(textW + LEAVE.extra) * expoIn((t - (e1 - LEAVE.dur)) / LEAVE.dur);
      if (t >= e1) return;
    }
    pieces.push(...rowPieces(r, dx, dy, clamp((t - s) / IN.color), C));
  });
  // rows of the previous caption still leaving (rows ≥ 2 of a long caption end after the next one starts)
  if (i > 0) {
    const pg = p.caps[i - 1], pT = p.T[i - 1];
    pg.rows.forEach((r, j) => {
      const e1 = T - OUT.before + j * IN.stagger;
      if (t >= e1) return;
      const dy = -OUT.d * expoIn((t - (e1 - OUT.dur)) / OUT.dur);
      pieces.push(...rowPieces(r, 0, dy, clamp((t - pT - j * IN.stagger) / IN.color), C));
    });
  }
  return { alpha: clamp((t - p.T[0]) / IN.fade), card, bar: g.bar, clip, pieces, tick };
}

/* ---------- bar cells: which are solid (seeded per tick, same in both versions) ---------- */
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
/** about half the cells solid (as in the clip), never 3 solid in a row of a column */
export function barSolid(tick: number, rows: number): boolean[] {
  const on: boolean[] = [];
  for (let i = 0; i < rows * 2; i++) {
    const r = i >> 1, c = i & 1;
    let s = hash((tick + 1000) * 7919 + i * 131 + 7) < .48;
    if (s && r >= 2 && on[(r - 1) * 2 + c] && on[(r - 2) * 2 + c]) s = false;
    on.push(s);
  }
  return on;
}

/** captions shown one after another, `each` s apiece (from 0.067 s, as the source): the times / end planOf takes */
export function timingOf(captions: string, each: string): [string, string] {
  const n = Math.max(1, captionsOf(captions).length), e = Math.max(.5, Number(each) || 2.8), t0 = .067;
  return [Array.from({ length: n }, (_, i) => (t0 + i * e).toFixed(3)).join(','), (t0 + n * e).toFixed(3)];
}
