/* MoMo step template — measured from legacy/design/Step.png; phone frame, screen fit, dim and tap from legacy/app/index.html
   (drawPhoneFrame, contentGeom, hlRect, drawDim, drawTap, build → _hl0). Shared by the Design and Render versions. */
import { clamp, eBack, eIn, eIO, eOut, lerp, ph } from '../_kit/anim';
import type { Box } from '../_kit/types';
import { CARD, fitRows, measure, type Row } from './layout';

/* ---------- text ---------- */
// "Bước N" Sans 58; headline Display 86 (PSD line spacing 114 then 103.5; later lines +109).
// Chip inside a sentence (PSD): its text 87.4 px, box 108 tall, 11.5 px padding, 13.3 px from the words around it,
// its baseline 4.5 px below the row's.
export const STEP_TEXT = {
  x: 134.3,
  label: { size: 58, base: 259.1 },
  head: { size: 86, bases: [393.6, 507.7, 611.2], lh: 109 },
  chip: { size: 87.4, h: 108, pad: 11.5, gap: 13.3, dBase: 4.5, top: 86.1 },
  maxRight: 960,   // clear of the phone (PHONE.x 1057, more when the camera zooms in): longer rows shrink (fitRows)
};
const QUOTED = /^(.*?)["“”]([^"“”]*)["“”](.*)$/;    // only the first "…" is a chip

export function stepRows(label: string, headline: string): Row[] {
  const T = STEP_TEXT, c = T.chip, rows: Row[] = [];
  if (label.trim()) rows.push({ i: 0, base: T.label.base, size: T.label.size, fam: 'S', x: T.x, text: label.trim() });
  headline.split('\n').map(l => l.trim()).filter(Boolean).forEach((line, j) => {
    const base = T.head.bases[j] ?? T.head.bases[T.head.bases.length - 1] + (j - T.head.bases.length + 1) * T.head.lh;
    const m = line.match(QUOTED), row: Row = { i: rows.length, base, size: T.head.size, fam: 'D', x: T.x, text: m ? m[1].trim() : line.replace(/["“”]/g, '') };
    if (m && m[2].trim()) {
      const text = m[2].trim(), x = row.text ? T.x + measure(row.text, 'D', T.head.size) + c.gap : T.x;
      const w = measure(text, 'D', c.size) + c.pad * 2, after = m[3].replace(/["“”]/g, '').trim();
      row.chip = { x, top: base + c.dBase - c.top, w, h: c.h, text, textX: x + c.pad, textBase: base + c.dBase, size: c.size };
      if (after) row.tail = { x: x + w + c.gap, text: after };
    }
    rows.push(row);
  });
  return fitRows(rows, T.maxRight);
}

/* ---------- phone (PSD size: 675×1404 at (1057, 191), screen hole 630×1361 r85) ---------- */
export const PHONE = { x: 1057, y: 191, w: 675, h: 1404, R: 105 };
export const SCREEN = { x: PHONE.x + 22, y: PHONE.y + 20, w: 630, h: 1361, r: 85 };

/** Rounded rectangle as SVG path data (r = 0 → plain rectangle). */
export function rrD(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  const f = (v: number) => +v.toFixed(2);
  return `M${f(x + r)} ${f(y)} H${f(x + w - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)} V${f(y + h - r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)} `
    + `H${f(x + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)} V${f(y + r)} A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)} Z`;
}
const P = PHONE, S = SCREEN, HOLE = rrD(S.x, S.y, S.w, S.h, S.r);
/** Step card (Step.png): card.webp at 41.9 % over #FFCDDD — fitted on the PSD export (≈ 1.4 / 255 error). */
export const STEP_CARD = { base: '#FFCDDD', alpha: .419 };

/** Vector phone frame (legacy drawPhoneFrame): rim with a metal gradient, dark inner edge, black bezel,
    dynamic island + camera, side buttons. */
export const FRAME = {
  rim: `${rrD(P.x, P.y, P.w, P.h, P.R)} ${HOLE}`,
  inner: `${rrD(P.x + 4, P.y + 4, P.w - 8, P.h - 8, P.R - 4)} ${HOLE}`,
  bezel: `${rrD(P.x + 7, P.y + 7, P.w - 14, P.h - 14, P.R - 7)} ${HOLE}`,
  island: rrD(P.x + 248, P.y + 39, 180, 53, 26.5),
  camera: { cx: P.x + 402, cy: P.y + 65.5, r1: 10, r2: 4.5 },
  buttons: [[-2.5, 255, 3, 66], [-2.5, 345, 3, 66], [-2.5, 180, 3, 34], [P.w - .5, 300, 3, 105]].map(([dx, by, bw, bh]) => rrD(P.x + dx, P.y + by, bw, bh, 1.5)),
  rimStops: [[0, '#9c9ca0'], [.04, '#e4e4e6'], [.1, '#b9b9bd'], [.5, '#cfcfd2'], [.9, '#b9b9bd'], [.96, '#e4e4e6'], [1, '#9c9ca0']] as [number, string][],
  colors: { inner: '#2b2b2e', bezel: '#121214', island: '#0d0d0f', cam1: '#1b2230', cam2: '#0a0f1a', button: '#a5a5a9' },
};
/** content mask: 8 px larger than the hole, r84, so the picture tucks under the opaque bezel */
export const SCREEN_MASK = rrD(S.x - 8, S.y - 8, S.w + 16, S.h + 16, 84);

/** Screenshot fitted to the screen width (or height), centred; taller pictures are cropped evenly top / bottom. */
export function screenGeom(iw: number, ih: number) {
  let s = S.w / iw; if (ih * s < S.h) s = S.h / ih;
  const dw = iw * s, dh = ih * s, over = dh - S.h;
  return { dx: S.x + (S.w - dw) / 2, dy: S.y - (over > 1 ? over / 2 : 0), dw, dh };
}

/* ---------- highlight: dim the screen except the target, pink border, tap ---------- */
export type { Box };
export const HL_BORDER = '#F35A9E', HL_BORDER_W = 4, DIM = '28,18,24';
export function hlRect(hl: Box, g: { dx: number; dy: number; dw: number; dh: number }) {
  const pad = 6, x = g.dx + hl.x * g.dw - pad, y = g.dy + hl.y * g.dh - pad, w = hl.w * g.dw + pad * 2, h = hl.h * g.dh + pad * 2;
  return { x, y, w, h, r: Math.min(22, h / 2, w / 2) };
}
export const dimRing = (R: { x: number; y: number; w: number; h: number; r: number }) =>
  `${rrD(S.x - 12, S.y - 12, S.w + 24, S.h + 24, 0)} ${rrD(R.x, R.y, R.w, R.h, R.r)}`;

/* ---------- timing (a step on its own: text, then the phone rises, then highlight + tap) ---------- */
export const TAP_T = 1.5;
/** when the highlight comes in: once the text is shown and read (legacy build → _hl0) */
export function hlStart(rows: Row[], headline: string) {
  const textDone = .34 + Math.max(0, rows.length - 1) * .09 + .9;
  return textDone + .6 + Math.min(.8, headline.replace(/\n/g, ' ').length * .012);
}
export const phoneDy = (tl: number) => (1 - eOut(ph(tl, .15, .8))) * 1080 * .8;
/* ---------- leaving: back to the step's first frame (no text, phone down behind the card, pattern at rest), so the
   next step's clip continues without a jump. tOut = time since the step starts leaving (< 0: not yet). ---------- */
export const STEP_OUT = .75;                                                              // text 0.3 s + 0.03 s / row, phone 0.6 s
export const phoneOut = (tOut: number) => eIn(ph(tOut, .05, .6));                       // 0 → 1: the rise played backwards
/** phone offset: rise + camera; leaving (0 → 1) the camera eases back to rest while the phone drops to where it started */
export const phoneY = (tl: number, camDy: number, leave = 0) => phoneDy(tl) + camDy * (1 - leave) + leave * 1080 * .8;
export const patternBack = (tOut: number) => 1 - eIO(ph(tOut, 0, .65));                 // pattern drift eases back to 0

/* ---------- camera: move the phone as little as possible (legacy camFit, "only when hidden") ----------
   The target (highlight, or the whole popup + highlight) must sit inside the view window with 34 px around it.
   Already inside → the phone stays where the PSD puts it. Hidden → slide just enough; zoom out (≥ 0.85) only when
   the target is taller than the window; popups keep their bottom (buttons) in view first. */
export const CAM_WIN = { y0: CARD.y0 + 70, y1: CARD.y1 - 60 }, CAM_MARGIN = 34;
export type Cam = { dy: number; z: number; cx: number; cy: number };
export const CAM_REST: Cam = { dy: 0, z: 1, cx: PHONE.x, cy: SCREEN.y };
const union = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };
export function camFit(g: { dy: number; dh: number }, hl: Box | null, pop: Box | null): Cam {
  const target = pop ? (hl ? union(pop, hl) : pop) : hl;
  if (!target) return CAM_REST;
  const { y0, y1 } = CAM_WIN, m = CAM_MARGIN, bh = target.h * g.dh, cy = g.dy + target.y * g.dh + bh / 2;
  const z = clamp((y1 - y0) / (bh + m * 2), .85, 1);
  const top = cy - (bh / 2 + m) * z, bot = cy + (bh / 2 + m) * z;
  let dy = 0;
  if (pop) { if (top < y0) dy = y0 - top; if (bot + dy > y1) dy = y1 - bot; }   // popup: its buttons (bottom) win
  else { if (bot > y1) dy = y1 - bot; if (top + dy < y0) dy = y0 - top; }
  const floor = CARD.y1 - 230 - (cy + (PHONE.y + PHONE.h - cy) * z);           // phone bottom ≤ 230 px above the card bottom
  return { dy: Math.max(dy, floor), z, cx: PHONE.x, cy };                       // zoom anchored on the phone's left edge
}
/** The camera moves while the phone rises (from 0.15 s) and is in place before the highlight (legacy, one-screen step). */
export function camAt(tl: number, hl0: number, cam: Cam): Cam {
  const at = hl0 - .15 >= .7 ? .15 : hl0 - .55, e = eIO(ph(tl, at, clamp(hl0 - at, .55, .9)));
  return { dy: cam.dy * e, z: lerp(1, cam.z, e), cx: cam.cx, cy: cam.cy };
}
export const hlIn = (tl: number, hl0: number) => eOut(ph(tl - hl0, 0, .35));
/** tap at TAP_T after the highlight: dot presses in and lifts, ripple spreads (t = time since the tap) */
export function tapAt(t: number, R: number) {
  if (t < 0 || t > .75) return null;
  const down = eBack(ph(t, 0, .18)), lift = ph(t, .45, .3), q = ph(t, .05, .6);
  return {
    ripple: q > 0 && q < 1 ? { r: R * (1 + q * 1.8), a: (1 - q) * .8, lw: 5 * (1 - q) + 1 } : null,
    dot: 1 - lift > 0 ? { a: 1 - lift, r: R * lerp(1.5, 1, down) * (1 + .15 * lift) } : null,
  };
}
export const tapRadius = (h: number) => clamp(h * .42, 26, 40);
