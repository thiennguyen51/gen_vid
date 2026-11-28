/* Layout of the ngang callout, shared by Scene.tsx and canvas.ts: a white card with the pink "3 Bands" bar on its left
   and bold lines of text + the "Ví Trả Sau" pill, over footage, the whole picture zooming in. Measured on 0401.mp4
   (1920×1080, 18.4–22 s).

   Text syntax (every text field): one row per line; the parts between * are pink, e.g.
     "Xây *\"bức tường xanh\"*"   →  Xây (ink) + "bức tường xanh" (pink). */
import { FS } from '../../scenes/_kit/canvas';
import { mix } from '../../scenes/_kit/anim';
import type { Values } from './config';

/* ---------- rich text ---------- */
export type Run = { text: string; pink: boolean };
/** "*" toggles pink; a line without "*" is all ink */
export function parseRich(line: string): Run[] {
  const out: Run[] = [];
  line.split('*').forEach((s, i) => { if (s) out.push({ text: s, pink: i % 2 === 1 }); });
  return out;
}
export const rowsOf = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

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

/** 0401 (ngang): card 1152–1896 × 90–488, right edge 24 px from the frame edge; 3 bold rows (700 60 px, caps 45)
    68.25 apart from baseline 196.5, regular row (400 58 px) 104 below; bar 38×295 (2×16 cells of 19×18.4) at x 1212;
    faint pink waves on the right ~45 % of the card. */
export const NGANG: CardSpec = {
  W: 1920, H: 1080, x: 1896, anchor: 'right', y: 90, r: 16,
  textDx: 140, padR: 50,
  size: 60, weight: 700, lh: 68.25, base0: 106.5, padB: 51,
  sub: { size: 58, weight: 400, lh: 68.25, gap: 104 },
  capH: 45,
  bar: { dx: 60, cw: 19, ch: 18.4, ext: 10 },
  waves: true,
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
/** 0401: ink #000, bar solid #FDA7B7 */
export const NGANG_COLORS = { pink: '#E83E93', ink: '#000000', bar: '#FDA7B7' };

/* ---------- bar texture: one cell of /momo/bands.png at (27, 0), 27×26 ---------- */
export const BANDS_URL = '/momo/bands.png';
export const BAND_TEX = { x: 27, y: 0, w: 27, h: 26, imgW: 54, imgH: 947 };
/** CSS background drawing that cell into a cw × ch box */
export const texCss = (cw: number, ch: number) =>
  `url(${BANDS_URL}) -${cw}px 0 / ${BAND_TEX.imgW * cw / BAND_TEX.w}px ${BAND_TEX.imgH * ch / BAND_TEX.h}px no-repeat`;

/* ---------- waves on the ngang card: horizontal sine lines on the right ~40 %, fading to the left ---------- */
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

/* ---------- "Ví Trả Sau" pill: white part with the label, pink square with the white momo logo ---------- */
export type PillSpec = { x: number; y: number; h: number; ink: string };
/** proportions read on 0401 (h 102) and 0331 (h 133): label ink from 0.34 h, 0.565 h bold (ink 2.73 h wide), square 0.24 h after
    its advance; pink square 1.255 h wide; logo 0.58 h */
export const PILL = { padL: .34, gap: .3, sq: 1.255, logo: .58, r: .12, size: .565, ring: 3 };
/** PILL.ring and these fills also in .pill, .square (scene.module.css) */
export const PILL_FILL = { edge: '#FCEEF3', mid: '#FFFFFF', sq0: '#EE5387', sq1: '#A41258', ring: 'rgba(255,222,236,.9)' };
export const LOGO_WHITE = '/momo/callout/logo_white.png';
export function pillGeom(P: PillSpec, label: string, align: 'left' | 'right' = 'left') {
  const size = P.h * PILL.size, tw = measure(label, size, 700);
  const wWhite = P.h * PILL.padL + tw + P.h * PILL.gap, w = wWhite + P.h * PILL.sq;
  const x = align === 'left' ? P.x : P.x - w;
  const lw = P.h * PILL.logo, lh = lw * 235 / 253;
  return {
    x, y: P.y, w, h: P.h, r: P.h * PILL.r, size, textX: x + P.h * PILL.padL, base: P.y + P.h / 2 + P.h * .43 / 2,
    sq: { x: x + wWhite, w: P.h * PILL.sq }, logo: { x: x + wWhite + (P.h * PILL.sq - lw) / 2, y: P.y + (P.h - lh) / 2, w: lw, h: lh },
  };
}

/* ---------- one frame of the card (static here) ---------- */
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

/** a card at rest (no motion): rows in their ink / pink colours, bar of the given geometry */
export function staticFrame(g: CardGeom, C: { pink: string; ink: string }): Frame {
  return {
    alpha: 1, card: { x: g.x, y: g.y, w: g.w, h: g.h, r: g.r }, bar: g.bar, tick: 0,
    clip: { x0: g.bar.x + g.bar.cw * 2, y0: g.y, x1: g.x + g.w, y1: g.y + g.h },
    pieces: g.rows.flatMap(r => rowPieces(r, 0, 0, 1, C)),
  };
}

/** 0401 bar (static): solid cells read from the frame, 16 rows × [left, right] */
export const NGANG_BAR = '10 10 01 10 10 01 00 01 10 10 01 10 10 01 00 01'.split(' ').flatMap(p => [p[0] === '1', p[1] === '1']);

/* ---------- zoom ----------
   0401.mp4 (30 fps) cut into the street-food shot at 18.367 s: the whole picture (footage + card + pill) zooms about
   (962, 571). Frame 0 (the cut) shows it ×2.0 with long radial streaks; from frame 1 the scale is .76 and eases back to 1
   in 9 frames ((1 − p)^2.5, 0.3 s); where the scaled picture leaves the frame its edges are mirrored. Streaks = average
   of copies scaled between s(t − SHUTTER) and s(t) (read on the card / pill edges of frames 551–562). */
const F = 1 / 30;
/** cx, cy also in .copy (scene.module.css) */
export const ZOOM = { cx: 962, cy: 571, s0: 2, s1: .76, dur: .3, shutter: F, reach: 1100, step: 5, maxCopies: 12 };
/** scale of the picture: ×2 on the cut frame, then .76 → 1 (the curve extended before frame 1 for the streaks) */
const eased = (t: number) => 1 - (1 - ZOOM.s1) * (1 - Math.min(1, (t - F) / ZOOM.dur)) ** 2.5;
export const zoomScale = (t: number) => t < F ? ZOOM.s0 : eased(t);
/** scales of the averaged copies (one when still): ~1 copy per 5 px of streak at the far corner, ≤ 12 */
export function zoomCopies(t: number) {
  const a = zoomScale(t), b = t < F ? ZOOM.s0 * 1.3 : eased(t - ZOOM.shutter);
  const n = Math.min(ZOOM.maxCopies, Math.ceil(Math.abs(a - b) * ZOOM.reach / ZOOM.step));
  if (n < 2) return [a];
  return Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
}
/** mirrored tiles needed around the picture: −1..1 when it is smaller than the frame */
export const tilesFor = (s: number) => s < 1 - 1e-4 ? [-1, 0, 1] : [0];

/* ---------- this scene ---------- */
/** pill right edge 1888 (32 px from the frame edge), top 914, 102 tall */
export const PILL_AT = { x: 1888, y: 914, h: 102, ink: '#000000' };
export const DURATION = 3.6;   // 18.37 → 22 s of the clip
export function layoutOf(v: Values) {
  const g = cardGeom(NGANG, rowsOf(v.headline), rowsOf(v.sub));
  return { f: staticFrame(g, v), pill: pillGeom(PILL_AT, v.label, 'right') };
}
