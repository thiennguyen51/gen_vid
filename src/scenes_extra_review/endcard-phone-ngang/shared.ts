/* Shared by the Design (Scene.tsx) and Render (canvas.ts) versions: the display list, the measured layout, the
   motion (functions of t), the built-in icons and buildScene(), which puts them together for a frame at time t. */
import { EASE, clamp, cubicBezier, lerp, ph } from '../_kit/anim';
import { FD, FS } from '../_kit/canvas';
import type { Values } from './config';

/* ---------- display list ----------
   The end card is built once per frame as a small display list (the nodes below) by buildScene(); Scene.tsx renders
   it as SVG (Design) and canvas.ts draws the same list on a 2D canvas (Render) — one geometry, two back-ends. */

export type Mat = [number, number, number, number, number, number];     // SVG matrix() / canvas transform() order
export type Stop = [number, string];
export type Paint = string | { lin: [number, number, number, number]; stops: Stop[] } | { rad: [number, number, number]; stops: Stop[] };
export type Font = { fam: 'D' | 'S'; size: number; weight: number };
/** Design only (the canvas ignores it): cls = rule names in scene.module.css (space-separated) that give the SVG
    element its constant presentation — solid fill / stroke colours, stroke width and caps, font, blend — instead of
    the node's own values (the canvas draws those; same numbers). Gradient paints stay per node. vars = CSS custom
    properties for computed values the rule reads (e.g. --size of a fitted font). */
export type Css = { cls?: string; vars?: Record<string, string> };
type PathStyle = { fill?: Paint; stroke?: Paint; lw?: number; cap?: 'round' | 'butt'; join?: 'round' | 'miter'; blend?: 'screen' };

export type Node =
  | { t: 'g'; m?: Mat; a?: number; clip?: string; kids: Node[] }                       // clip: path data in the group's coords
  | ({ t: 'path'; d: string } & PathStyle & Css)
  | ({ t: 'text'; x: number; y: number; s: string; font: Font; fill: Paint } & Css)    // y = baseline
  | { t: 'img'; key: string; href: string; x: number; y: number; w: number; h: number; src?: [number, number, number, number] };   // src: sub-rect of the picture

export const g = (kids: Node[], o: { m?: Mat; a?: number; clip?: string } = {}): Node => ({ t: 'g', kids, ...o });
export const path = (d: string, o: PathStyle & Css): Node => ({ t: 'path', d, ...o });
export const text = (s: string, x: number, y: number, font: Font, fill: Paint, css: Css = {}): Node => ({ t: 'text', s, x, y, font, fill, ...css });
export const px = (v: number) => `${v}px`;

/* path data helpers */
const f = (v: number) => +v.toFixed(2);
export const rectD = (x: number, y: number, w: number, h: number) => `M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z`;
export function rrectD(x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}` +
    `H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;
}
export const circleD = (cx: number, cy: number, r: number) => `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}Z`;
/** polygon with rounded corners (concave and convex), as path data */
export function roundPolyD(P: [number, number][], r: number) {
  const n = P.length;
  let d = `M${f((P[n - 1][0] + P[0][0]) / 2)} ${f((P[n - 1][1] + P[0][1]) / 2)}`;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n];
    const li = Math.hypot(p[0] - a[0], p[1] - a[1]), lo = Math.hypot(b[0] - p[0], b[1] - p[1]), rr = Math.min(r, li / 2, lo / 2);
    const din = [(p[0] - a[0]) / li, (p[1] - a[1]) / li], dout = [(b[0] - p[0]) / lo, (b[1] - p[1]) / lo];
    const sweep = din[0] * dout[1] - din[1] * dout[0] > 0 ? 1 : 0;
    d += `L${f(p[0] - din[0] * rr)} ${f(p[1] - din[1] * rr)}A${f(rr)} ${f(rr)} 0 0 ${sweep} ${f(p[0] + dout[0] * rr)} ${f(p[1] + dout[1] * rr)}`;
  }
  return d + 'Z';
}
/** 45° "/" stripes covering (x, y, w, h): period P, dark width, phase — as one path (clip it to the face) */
export function stripesD(x: number, y: number, w: number, h: number, P: number, dark: number, phase: number) {
  let d = '';
  const a = ((phase % P) + P) % P;
  for (let sx = x + a - Math.ceil(h / P + 1) * P; sx < x + w + h; sx += P)
    d += `M${f(sx)} ${f(y)}L${f(sx + dark)} ${f(y)}L${f(sx + dark - h)} ${f(y + h)}L${f(sx - h)} ${f(y + h)}Z`;
  return d;
}
export const mul = (A: Mat, B: Mat): Mat => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
/** scale s about (cx, cy) */
export const scaleAt = (s: number, cx: number, cy: number, sy = s): Mat => [s, 0, 0, sy, cx * (1 - s), cy * (1 - sy)];
export const rotAt = (deg: number, cx: number, cy: number): Mat => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
};

/* ---------- layout ----------
   MoMo "phone + service list" end card (Liên Kết Thanh Toán clips): khongphian.mp4 14.0–17.9 s (ngang), gamer.mp4
   13.0–17.7 s (dọc), bachkhoa3.mp4 17.7–24.6 s (tối), toanquyen.mp4 / changiaodich.mp4 (badge variants).
   Measured on the final frames (25 fps). Shared by the Design and Render versions.

   Canonical space = the khongphian frame (1920×1080) at the end of the clip: the phone group (render, glass tray,
   list rows, badge) is laid out there once; each format / theme places it with a similarity (k, tx, ty). */

export type Fmt = 'ngang';
export type Theme = 'light' | 'dark';
type Sim = { k: number; tx: number; ty: number };
type Pt = [number, number];

/* ---------- phone render assets: the clip's last frame with the tray / rows / badge zone rebuilt from its first frame
   (3D phone + frosted screen glass, warped by the inverse camera), badge zone inpainted, barcode column removed, card
   notches filled and 120 px smeared below the card (the zoom lifts the picture's bottom edge). Canonical → asset
   frame by `sim`, then cropped at `crop`. ---------- */
export const PHONE = {
  light_ngang: { url: 'momo/endcard/phone_ngang.webp', sim: { k: 1, tx: 0, ty: 0 }, crop: [965, 67] as Pt, w: 892, h: 1070 },
  light_doc: { url: 'momo/endcard/phone_doc.webp', sim: { k: .951, tx: -807.8, ty: 642.5 }, crop: [80, 748] as Pt, w: 913, h: 1007 },
  dark: { url: 'momo/endcard/phone_dark.webp', sim: { k: 1.111, tx: -159.2, ty: -69.5 }, crop: [965, 0] as Pt, w: 955, h: 1080 },
};
export type PhoneKey = keyof typeof PHONE;

/* ---------- text column ----------
   ngang (khongphian): chip box (64, 66) 598×114, Display 81.4 (ink 568 wide), baseline 26 px above the box bottom;
   headline Display 85.7, baseline 265 (85 below the chip box); sub Sans 650 50.2 (width fits 600, strokes look
   heavier), baselines 346.5 / 407.5.
   doc (gamer): chip box (110, 333) 592×113, Display 80.4; headline 84.6 baseline 518.3; sub 47.7, 590.5 / 648.5.
   toanquyen: kicker Sans 500 52.7, baseline 128; headline rows Display 67 (fitted to the column), baselines 209 / 289 /
   372 (1.21 × size); CTA face (71, 454) 382×63. bachkhoa3 (dark): Display 75 at x 79, baselines 141 / 231 / 321. */
export type TextSpec = {
  x: number; width: number; top: number;
  kicker: { size: number; gap: number };                       // Sans 500; gap: its baseline → a chip's top
  chip: { x: number; h: number; size: number; padL: number; padR: number; base: number };
  head: { size: number; lh: number; first: number };           // max size; lh × size; first: chip bottom → first baseline
  sub: { size: number; lh: number; gap: number };              // gap: last headline baseline → first sub baseline
  cta: { size: number; h: number; gap: number };               // gap: last baseline → CTA box top
};

/* ---------- background: horizontal sine bands, fading in toward the right ---------- */
export type Waves = { period: number; thick: number; amp: number; lambda: number; xMin: number; y0: number; color: string; stops: [number, number][] };

/* ---------- "3 bands" barcode column on the card's right edge (cells flicker, see bandSolid) ---------- */
export type Bands = { x: number; cw: number; ch: number; groups: { y: number; rows: number; a: number }[] };

export type Spec = {
  W: number; H: number;
  sim: Record<Theme, Sim>;                                     // canonical → frame
  phone: Record<Theme, PhoneKey>;
  card: Pt[] | null;                                           // notched card the light render is clipped to
  waves: Waves;
  bands: Bands | null;
  text: Record<Theme, TextSpec>;
  logo: Record<Theme, { x: number; y: number; w: number; h: number }>;   // momo logo (253×235 art)
  footer: Record<Theme, { x: number; y: number; h: number }>;           // optional badge image next to the logo (height fixed)
};

const BAND_COLOR = '#F9C2DC';
// ngang waves: band centres y0 + k·43.2 − 16.5·cos(2π(x − 1920)/440), 20.5 thick; band colour (#F9C2DC at x = 1910)
// mixed over the background by x: 880 → 0, 1060 .15, 1300 .27, 1500 .46, 1700 .73, 1920 1
const WAVES_NGANG: Waves = { period: 43.2, thick: 20.5, amp: 16.5, lambda: 440, xMin: 1920, y0: 50.5, color: BAND_COLOR,
  stops: [[880, 0], [1060, .146], [1300, .268], [1500, .463], [1700, .73], [1920, 1]] };

const TEXT_NGANG: TextSpec = {
  x: 60.5, width: 840, top: 66,
  kicker: { size: 53, gap: 24 },
  chip: { x: 64, h: 114, size: 81.4, padL: 16.3, padR: 13.7, base: 86.7 },
  head: { size: 85.7, lh: 1.21, first: 85 },
  sub: { size: 50.2, lh: 61, gap: 81.5 },
  cta: { size: 41.5, h: 63, gap: 82 },
};
const TEXT_DARK_NGANG: TextSpec = { ...TEXT_NGANG, x: 79, top: 76.5, width: 900, head: { size: 75, lh: 1.2, first: 85 } };

export const SPECS: Record<Fmt, Spec> = {
  ngang: {
    W: 1920, H: 1080,
    sim: { light: PHONE.light_ngang.sim, dark: PHONE.dark.sim },
    phone: { light: 'light_ngang', dark: 'dark' },
    // card: top 66.5 (x ≥ 1006), left 965 (y 131–954), bottom 1018.5 (x ≥ 1103), right 1857.5; top-right notch to 1781 / 104
    card: [[1006, 66.5], [1781, 66.5], [1781, 104], [1857.5, 104], [1857.5, 1018.5], [1103.5, 1018.5], [1103.5, 953.5], [965, 953.5], [965, 131], [1006, 131]],
    waves: WAVES_NGANG,
    // 2 columns 26.5 wide at x 1805; groups of 8 rows (26.4) at y 66 / 431 / 800 (the last one faint)
    bands: { x: 1805, cw: 26.5, ch: 26.4, groups: [{ y: 66, rows: 8, a: 1 }, { y: 431, rows: 8, a: 1 }, { y: 800, rows: 8, a: .35 }] },
    text: { light: TEXT_NGANG, dark: TEXT_DARK_NGANG },
    // light: logo 121×112.5 at (64, 901) (khongphian); dark (bachkhoa3): 148×137.5 at (65, 881), badge 344×135 at (280, 881)
    logo: { light: { x: 64, y: 901, w: 121, h: 112.5 }, dark: { x: 65, y: 881, w: 148, h: 137.5 } },
    footer: { light: { x: 228, y: 901, h: 112 }, dark: { x: 280, y: 881, h: 135 } },
  },
};

/* ---------- colours ---------- */
// accent words (*…*) #E93D95 in toanquyen / changiaodich / bachkhoa3; CTA face #F2419D; chip #E93B94 / stripes #C71976
// (the Design's copies: scene.module.css — .svg / .dark --ink, --accent; .bg, .chipFace, .chipStripes, .ctaFace)
export const COLORS = {
  light: { bg: '#FDEBF4', ink: '#000000', accent: '#E93D95', chipA: '#E93B94', chipB: '#C71976', cta: '#F2419D' },
  dark: { bg: '#000000', ink: '#FFFFFF', accent: '#E93D95', chipA: '#E93B94', chipB: '#C71976', cta: '#F2419D' },
};

/* ---------- fonts ---------- */
export const fontStr = (fam: 'D' | 'S', size: number, weight = 400) => `${weight} ${size}px ${fam === 'D' ? FD : FS}`;
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measureW(text: string, fam: 'D' | 'S', size: number, weight = 400) { mctx!.font = fontStr(fam, size, weight); return mctx!.measureText(text).width; }

/* ---------- the list plane: homography flat (u, v) → canonical px ----------
   Flat: rows 600 wide; row pitch 111.1, row 96.5 tall (4 rows = 430). Fitted so the 4 measured rows have equal flat
   heights (113 / 110 / 112 / 114 → uniform) and the Spotify icon (a square) comes out 57 × 54 px. Row edges in the
   frame: left x = 1187 − .237 (y − 430), right x = 1629 + .285 (y − 430); first row top 415.5, last row bottom 721.5. */
export const FLAT = { w: 600, pitch: 111.1, rowH: 96.5 };
const LX = (y: number) => 1187 - .237 * (y - 430), RX = (y: number) => 1629 + .285 * (y - 430);
function solve(A: number[][], b: number[]) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function homography(src: Pt[], dst: Pt[]) {
  const A: number[][] = [], b: number[] = [];
  src.forEach(([u, v], i) => { const [x, y] = dst[i]; A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x); A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y); });
  return [...solve(A, b), 1];
}
const HM = homography([[0, 0], [600, 0], [600, 430], [0, 430]], [[LX(415.5), 415.5], [RX(415.5), 415.5], [RX(721.5), 721.5], [LX(721.5), 721.5]]);
/** flat → canonical */
export function proj(u: number, v: number): Pt {
  const h = HM, w = h[6] * u + h[7] * v + 1;
  return [(h[0] * u + h[1] * v + h[2]) / w, (h[3] * u + h[4] * v + h[5]) / w];
}
/** local affine of the plane at (u, v), as a canvas / SVG matrix that maps flat coords (relative to u, v) to canonical */
export function localAffine(u: number, v: number): [number, number, number, number, number, number] {
  const e = .5, p = proj(u, v), pu = proj(u + e, v), pv = proj(u, v + e);
  return [(pu[0] - p[0]) / e, (pu[1] - p[1]) / e, (pv[0] - p[0]) / e, (pv[1] - p[1]) / e, p[0], p[1]];
}
/** a flat rounded rect, projected: polygon in canonical px (corners sampled) */
export function projRoundRect(x: number, y: number, w: number, h: number, r: number, steps = 5): Pt[] {
  const out: Pt[] = [], c: [number, number, number][] = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  for (const [cx, cy, a0] of c) for (let i = 0; i <= steps; i++) { const a = a0 + i / steps * Math.PI / 2; out.push(proj(cx + r * Math.cos(a), cy + r * Math.sin(a))); }
  return out;
}
export const polyD = (P: Pt[]) => 'M' + P.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';

/* ---------- tray (clear glass panel the rows sit in) and its rise ----------
   final: flat (−28, −26) – (628, 432), rim 2.5 px; it rises out of the frosted screen glass, whose top edge is at
   canonical y 492 (flat v 130). */
export const TRAY = { u0: -28, u1: 628, v0: -26, v1: 432, vStart: 130, r: 16 };

/* ---------- badge (flat pill above the tray; canonical px) ----------
   khongphian: 1188–1633 × 214–369, radius 18, white 2 px rim; gradient #BE2673 (top-left) → #DA3488 (top-right),
   darker bottom (#A81B62 / #C92C7B). */
export const BADGE = { x: 1188, y: 214, w: 446, h: 156, r: 18 };
export type BadgeKind = 'fee' | 'toggle' | 'shield';

/* ---------- motion ----------
   Motion of the phone end card, read at 25 fps (scene t = source t − cut: khongphian 14.00, gamer 13.00,
   bachkhoa3 17.72, toanquyen 17.44). The same timings in every clip.
     camera   1 · 0.035–0.413 s: the phone group comes from ×1/0.85 about (1417, 1339) — port y 659 → 761
              2 · 1.502–1.848 s: ×(1/0.913, 1/0.9245) about (1417, 1724) → 1 (room for the badge); both S-curves
     tray     clear glass rises out of the frosted screen glass, 0.18–0.44 s
     rows     fade in (0.45 s) + slide up, 0.08 s apart from 0.18 s
     text     chip opens from its centre + its text rises inside (0.25 s, 0.32 s); headline fades in + rises 28 px from
              0.40 s; subline the same at 0.64 s
     badge    rises 80 px from behind the tray (1.725–2.5 s, most of it by 1.9 s), ×0.78 → 1 (1.73–2.10 s),
              fades in 1.70–2.20 s; its text rises inside (line 2 0.04 s later); coin icon pops 2.10–2.39 s
              (overshoot 1.02); toggles swap 2.40–2.56 s and back 2.68–2.84 s
     bands    cells change every 0.19 s */

const out = EASE.out.fn;
const quadOut = (u: number) => 1 - (1 - u) ** 2;

/* ---------- camera ---------- */
const cam = cubicBezier(.55, .1, .37, .9);
const A1 = [1417, 1339], K1 = 1 / .85, A2 = [1417, 1724], K2 = [1 / .913, 1 / .9245];
/** canonical → canonical at t: x' = sx·x + tx, y' = sy·y + ty */
export function camera(t: number) {
  const p1 = cam(ph(t, .035, .378)), p2 = cam(ph(t, 1.502, .346));
  const k1 = lerp(K1, 1, p1), k2x = lerp(K2[0], 1, p2), k2y = lerp(K2[1], 1, p2);
  return {
    sx: k1 * k2x, sy: k1 * k2y,
    tx: A1[0] + k1 * (A2[0] - k2x * A2[0] - A1[0]),
    ty: A1[1] + k1 * (A2[1] - k2y * A2[1] - A1[1]),
  };
}

/* ---------- text ---------- */
/** chip: width opens from its centre, text rises inside by the chip height (fitted: t0 .249, d .321) */
const chipEase = cubicBezier(0, .27, 0, .786);
export const chipOpen = (t: number) => chipEase(ph(t, .249, .321));
/** a text line: fade (quad out, 0.52 s) + rise 28 px (cubic out, 0.44 s) */
export function lineIn(t: number, t0: number, rise = 28) {
  return { a: quadOut(ph(t, t0, .52)), dy: rise * (1 - out(ph(t, t0, .44))) };
}
export const HEAD_T0 = .40, SUB_T0 = .64, LINE_STEP = .08, CTA_DELAY = .24;

/* ---------- tray + rows ---------- */
export function trayIn(t: number) {
  return { rise: out(ph(t, .18, .26)), a: ph(t, .16, .1) };
}
export const ROW_T0 = .18, ROW_STEP = .08;
export function rowIn(t: number, i: number) {
  const s = ROW_T0 + ROW_STEP * i;
  return { a: quadOut(ph(t, s, .45)), dv: 34 * (1 - out(ph(t, s, .45))) };
}

/* ---------- badge ---------- */
const bA = cubicBezier(.007, .243, .739, 1.079), bY = cubicBezier(.093, 1.075, .346, .921), bS = cubicBezier(.094, .357, .24, 1.075);
export function badgeIn(t: number) {
  return {
    a: clamp(bA(ph(t, 1.70, .498))),
    s: lerp(.78, 1, bS(ph(t, 1.733, .366))),
    dy: 80 * (1 - bY(ph(t, 1.725, .78))),
    text: [out(ph(t, 1.72, .42)), out(ph(t, 1.76, .42))],     // 0..1 per line: risen into place inside the pill (45 px low at 1.80 s)
  };
}
/** coin icon: pops from 0 with an overshoot (fitted: 2.095 + 0.294 s), turning from −40° */
const pop = cubicBezier(.122, -.218, .436, 1.214);
export function coinIn(t: number) {
  const u = ph(t, 2.095, .294);
  return { s: Math.max(0, pop(u)), rot: -40 * (1 - out(u)) };
}
/** toggles: 0 = top on / bottom off, 1 = swapped */
export function toggleSwap(t: number) {
  const e = EASE.inOut.fn;
  return e(ph(t, 2.40, .16)) - e(ph(t, 2.68, .16));
}

/* ---------- band cells: 2 columns × rows per group, which are solid; a new pattern every 0.19 s ---------- */
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
export const bandTick = (t: number) => Math.floor(Math.max(0, t) / .19);
/** ~35 % solid, never 3 stacked in a column */
export function bandSolid(tick: number, group: number, rows: number): boolean[] {
  const on = new Array<boolean>(rows * 2).fill(false);
  for (let i = 0; i < rows * 2; i++) {
    const r = i >> 1, c = i & 1;
    if (r >= 2 && on[(r - 1) * 2 + c] && on[(r - 2) * 2 + c]) continue;
    on[i] = hash(tick * 7919 + group * 131 + i * 17 + 3) < .35;
  }
  return on;
}

/* ---------- built-in icons ----------
   Built-in icons, as display-list nodes centred on (0, 0). Row icons / marks are in flat list units (row 96.5 tall,
   icon slot 58); badge icons in canonical px. Shapes redrawn after the clips' renders (not traced). Solid colours /
   strokes / fonts are mirrored by the rule named in `cls` (scene.module.css: row icons, row marks, badge icons). */

export type RowIcon = 'googleplay' | 'netflix' | 'apple' | 'spotify' | 'youtube' | 'blank';
export type Mark = 'ok' | 'warn' | '';

/** row icon from the service name */
export function iconOf(name: string): RowIcon {
  const n = name.toLowerCase();
  if (n.includes('google') || n.includes('play')) return 'googleplay';
  if (n.includes('netflix')) return 'netflix';
  if (n.includes('apple') || n.includes('icloud') || n.includes('app store')) return 'apple';
  if (n.includes('spotify')) return 'spotify';
  if (n.includes('youtube')) return 'youtube';
  return 'blank';
}

export function rowIcon(k: RowIcon): Node {
  switch (k) {
    case 'googleplay': {   // 4-colour play triangle, 44 × 50
      const TL: [number, number] = [-19, -24], BL: [number, number] = [-19, 24], T: [number, number] = [24, 0], C: [number, number] = [-1, 0];
      const U: [number, number] = [9, -8.4], D: [number, number] = [9, 8.4];
      const poly = (P: [number, number][]) => 'M' + P.map(p => p.join(' ')).join('L') + 'Z';
      return g([
        path(poly([TL, C, BL]), { fill: { lin: [-19, -24, -1, 0], stops: [[0, '#1E9BF0'], [1, '#2ACFFF']] } }),
        path(poly([TL, U, C]), { fill: { lin: [-19, -24, 9, -8], stops: [[0, '#2CD36C'], [1, '#48E58A']] } }),
        path(poly([U, T, D, C]), { fill: '#FFC928', cls: 'playYellow' }),
        path(poly([BL, C, D]), { fill: { lin: [-19, 24, 9, 8], stops: [[0, '#E4263C'], [1, '#FF4D57']] } }),
      ]);
    }
    case 'netflix':        // red N, 22 × 33
      return g([
        path('M-11 -16.5H-4V16.5H-11Z', { fill: '#B1060F', cls: 'netflixStem' }),
        path('M4 -16.5H11V16.5H4Z', { fill: '#B1060F', cls: 'netflixStem' }),
        path('M-11 -16.5H-4L11 16.5H4Z', { fill: '#E50914', cls: 'netflixDiag' }),
      ]);
    case 'apple':          // black apple, 29 × 35
      return g([
        path('M0 -8.5C4 -11.5 11.5 -11 13.5 -5.5C9.5 -3 9.5 4 14.5 6.5C12.5 12 9 16.5 6 16.5C3.5 16.5 2.5 15 0 15C-2.5 15 -3.5 16.5 -6 16.5C-10 16.5 -14.5 8 -14.5 1C-14.5 -7 -9.5 -11.5 -5 -11C-3 -11 -1.5 -8.5 0 -8.5Z', { fill: '#111111', cls: 'apple' }),
        path('M0.5 -11C0.5 -15 3.5 -18 7.5 -18.5C7.5 -14.5 4.5 -11.5 0.5 -11Z', { fill: '#111111', cls: 'apple' }),
      ]);
    case 'spotify':        // green tile with the white mark + wordmark
      return g([
        path(rrectD(-30, -28, 60, 58, 9), { fill: '#2CEB5F', cls: 'spotifyTile' }),
        path(circleD(-17, 1, 5), { fill: '#FFFFFF', cls: 'spotifyDot' }),
        path('M-20 -0.6Q-17 -1.7 -13.8 -0.2M-19.7 1.6Q-17 0.7 -14.4 1.9M-19.2 3.5Q-17 2.8 -15 3.7', { stroke: '#2CEB5F', lw: .9, cap: 'round', cls: 'spotifyWaves' }),
        text('Spotify', -10.5, 4.4, { fam: 'S', size: 9.5, weight: 700 }, '#FFFFFF', { cls: 'spotifyWord' }),
      ]);
    case 'youtube':
      return g([
        path(rrectD(-20, -14, 40, 28, 8), { fill: '#FF1A1A', cls: 'youtubeFace' }),
        path('M-5 -7L8 0L-5 7Z', { fill: '#FFFFFF', cls: 'youtubePlay' }),
      ]);
    default:
      return path(rrectD(-23, -23, 46, 46, 6), { fill: '#D9D7D8', cls: 'blankIcon' });
  }
}

/** status mark at the right end of a row: green check shield / red warning triangle */
export function markIcon(k: Mark): Node | null {
  if (k === 'ok') return g([
    path('M0 -19L16 -13V-1C16 9 8 16 0 19C-8 16 -16 9 -16 -1V-13Z', { fill: { lin: [0, -19, 0, 19], stops: [[0, '#3CCB5C'], [1, '#1E9E3C']] } }),
    path('M-7.5 0.5L-2 6L8 -5', { stroke: '#FFFFFF', lw: 4.2, cap: 'round', join: 'round', cls: 'okCheck' }),
  ]);
  if (k === 'warn') return g([
    path('M0 -19C1.6 -19 2.6 -18.2 3.4 -16.8L19.2 11.6C20.6 14.2 19 17 16 17H-16C-19 17 -20.6 14.2 -19.2 11.6L-3.4 -16.8C-2.6 -18.2 -1.6 -19 0 -19Z', { fill: '#E5243B', cls: 'warnFace' }),
    path('M0 -8V4', { stroke: '#FFFFFF', lw: 4.4, cap: 'round', cls: 'warnBar' }),
    path(circleD(0, 10.5, 2.6), { fill: '#FFFFFF', cls: 'warnDot' }),
  ]);
  return null;
}

/* ---------- badge icons (canonical px) ---------- */
/** "no fee" coin: pink disc with a bevel, white ring + strike, pale "$" (khongphian: centre (1555, 293), Ø 100) */
export function coinIcon(theme: 'light' | 'dark'): Node {
  const ring = theme === 'light' ? '#FFFFFF' : '#5B2A40';
  return g([
    path(circleD(0, 0, 50), { fill: { rad: [-14, -16, 62], stops: [[0, '#E2509C'], [.75, '#CB1F7B'], [1, '#B8156C']] } }),
    path(circleD(0, 0, 43), { fill: { lin: [-30, -30, 30, 30], stops: [[0, '#C9167A'], [1, '#E0469A']] } }),
    path(circleD(0, 0, 37.5), { stroke: ring, lw: 5, cls: 'coinRing' }),
    text('$', -15.5, 22, { fam: 'S', size: 62, weight: 800 }, '#F7CDE2', { cls: 'coinDollar' }),
    path('M-26.5 -26.5L26.5 26.5', { stroke: ring, lw: 5, cap: 'butt', cls: 'coinRing' }),
  ]);
}
/** two switches 88 × 40: top on (green), bottom off; swap 0..1 moves both knobs (toanquyen: x 1488, y 248 / 295) */
export function togglesIcon(swap: number): Node {
  const pill = (y: number, on: number) => {
    const kx = -24 + 48 * on;
    return g([
      path(rrectD(-44, y - 20, 88, 40, 20), { fill: { lin: [0, y - 20, 0, y + 20], stops: [[0, mixHex('#8F8F8F', '#55BF57', on)], [1, mixHex('#7A7A7A', '#43A345', on)]] } }),
      path(rrectD(-44, y - 20, 88, 40, 20), { stroke: 'rgba(255,255,255,.35)', lw: 1.5, cls: 'toggleRim' }),
      path(circleD(kx, y, 16), { fill: '#FFFDEA', cls: 'toggleKnob' }),
      path(circleD(kx, y, 6.5), { fill: mixHex('#4A4A4A', '#2F7D33', on) }),
    ]);
  };
  return g([pill(-23.5, 1 - swap), pill(23.5, swap)]);
}
/** pink shield with a white check and a sparkle (changiaodich: centre (1535, 300), 92 tall) */
export function shieldIcon(): Node {
  return g([
    path('M0 -46C12 -38 26 -35 40 -35C40 -10 40 2 37 12C32 30 17 41 0 47C-17 41 -32 30 -37 12C-40 2 -40 -10 -40 -35C-26 -35 -12 -38 0 -46Z',
      { fill: { lin: [-40, -46, 40, 47], stops: [[0, '#F05AA6'], [.55, '#D61C80'], [1, '#A80D62']] } }),
    path('M-18 0L-5 13L19 -12', { stroke: '#FFFFFF', lw: 9, cap: 'round', join: 'round', cls: 'shieldCheck' }),
    path('M44 -50Q46 -38 56 -36Q46 -34 44 -22Q42 -34 32 -36Q42 -38 44 -50Z', { fill: { lin: [32, -50, 56, -22], stops: [[0, '#F06AAE'], [1, '#D2207F']] } }),
  ]);
}

export function mixHex(a: string, b: string, t: number) {
  const h = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const A = h(a), B = h(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('');
}

/* ---------- the end card at time t ----------
   The end card at time t as a display list (see the display list section). Positions: layout, timings: motion. Each
   node with a constant look names its rule in scene.module.css (`cls`) — the Design takes the look from there, the
   canvas from the values given here (the same). */

export const ASSETS = {
  phone_light_ngang: PHONE.light_ngang.url,
  phone_light_doc: PHONE.light_doc.url,
  phone_dark: PHONE.dark.url,
  bands: 'momo/bands.png',
  logoWhite: 'momo/endcard/logo_white.png',
};
export const DEFAULT_LOGO = 'momo/logo.png';
export const FONTS = ['400 85px "Momo Trust Display"', '400 50px "Momo Trust Sans"', '500 50px "Momo Trust Sans"', '650 50px "Momo Trust Sans"', '700 33px "Momo Trust Sans"', '800 60px "Momo Trust Sans"'];

export const themeOf = (v: Values): Theme => /t[ốo]i|dark|đen/i.test(v.theme) ? 'dark' : 'light';
export const badgeKindOf = (s: string): BadgeKind => {
  if (/g[ạa]t|toggle|switch|công tắc/i.test(s)) return 'toggle';
  if (/khi[êe]n|shield|check/i.test(s)) return 'shield';
  return 'fee';
};
export const durationOf = (v: Values, def: number) => { const d = parseFloat(v.duration); return isFinite(d) && d >= 2.5 ? Math.min(d, 20) : def; };
const lines = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/* ---------- left text column ---------- */
type Run = { x: number; text: string; accent: boolean };
type TLine = { base: number; x: number; font: Font; runs: Run[]; t0: number; cls: 'kicker' | 'head' | 'sub' };   // cls: its rule
export type TextLayout = { lines: TLine[]; chip: null | { x: number; top: number; w: number; h: number; textX: number; base: number; font: Font; text: string };
  cta: null | { x: number; top: number; w: number; h: number; textX: number; base: number; font: Font; text: string; t0: number } };

function runsOf(s: string, x: number, font: Font): Run[] {
  const parts = s.split('*'), out: Run[] = [];
  let acc = '';
  parts.forEach((p, i) => {
    if (!p) return;
    out.push({ x: x + (acc ? measureW(acc, font.fam, font.size, font.weight) : 0), text: p, accent: i % 2 === 1 });
    acc += p;
  });
  return out;
}
const fitSize = (ls: string[], fam: 'D' | 'S', weight: number, max: number, width: number) =>
  Math.min(max, ...ls.map(l => { const w = measureW(l.replace(/\*/g, ''), fam, 100, weight); return w > 0 ? width * 100 / w : max; }));

export function textLayout(T: TextSpec, v: Values): TextLayout {
  const out: TextLayout = { lines: [], chip: null, cta: null };
  const H = lines(v.headline), S = lines(v.sub);
  const hs = H.length ? fitSize(H, 'D', 400, T.head.size, T.width) : T.head.size, lh = hs * T.head.lh;
  let top = T.top, base: number | null = null;
  // kicker (toanquyen): Sans 500, cap top at the column top; the first headline row 1.21 × its size below
  if (v.kicker.trim()) {
    const size = fitSize([v.kicker], 'S', 500, T.kicker.size, T.width), font: Font = { fam: 'S', size, weight: 500 };
    const kb = top + size * 1.17;
    out.lines.push({ base: kb, x: T.x, font, runs: runsOf(v.kicker.trim(), T.x, font), t0: .25, cls: 'kicker' });
    top = kb + T.kicker.gap; base = kb + hs * 1.21;
  }
  if (v.chip.trim()) {
    const C = T.chip, size = fitSize([v.chip], 'D', 400, C.size, T.width - C.padL - C.padR), font: Font = { fam: 'D', size, weight: 400 };
    const w = measureW(v.chip.trim(), 'D', size) + C.padL + C.padR;
    out.chip = { x: C.x, top, w, h: C.h, textX: C.x + C.padL, base: top + C.base + 1.5, font, text: v.chip.trim() };
    base = top + C.h + T.head.first;
  }
  base ??= top + hs * .86;
  H.forEach((l, i) => {
    const font: Font = { fam: 'D', size: hs, weight: 400 };
    out.lines.push({ base: base!, x: T.x, font, runs: runsOf(l, T.x, font), t0: HEAD_T0 + LINE_STEP * i, cls: 'head' });
    base! += lh;
  });
  let last = H.length ? base - lh : base - hs;
  const ss = S.length ? fitSize(S, 'S', 650, T.sub.size, T.width) : T.sub.size, sT0 = SUB_T0 + LINE_STEP * Math.max(0, H.length - 1);
  let sb = last + T.sub.gap * (H.length ? 1 : .6);
  S.forEach(l => {
    const font: Font = { fam: 'S', size: ss, weight: 650 };
    out.lines.push({ base: sb, x: T.x - 1.5, font, runs: runsOf(l, T.x - 1.5, font), t0: sT0, cls: 'sub' });
    last = sb; sb += T.sub.lh * ss / T.sub.size;
  });
  // CTA (toanquyen): Sans 700 41.5 white on a pink face 63 tall, 12 px padding; face top 82 below the last baseline
  if (v.cta.trim()) {
    const C = T.cta, size = fitSize([v.cta], 'S', 700, C.size, T.width - 40), font: Font = { fam: 'S', size, weight: 700 }, pad = 13;
    const w = measureW(v.cta.trim(), 'S', size, 700) + pad * 2, ctaTop = last + C.gap, x = T.x + 11;
    out.cta = { x, top: ctaTop, w, h: C.h, textX: x + pad, base: ctaTop + C.h / 2 + size * .37, font, text: v.cta.trim(), t0: sT0 + (S.length ? CTA_DELAY : 0) };
  }
  return out;
}

/* ---------- rows ---------- */
type RowItem = { header: string } | { name: string; sub: string; mark: Mark };
function markOf(m: string): Mark {
  if (/^(✓|✔|ok|v)$/i.test(m)) return 'ok';
  if (/^(!|⚠|warn)$/i.test(m)) return 'warn';
  return '';
}
export function rowsOf(s: string): RowItem[] {
  return lines(s).slice(0, 4).map(l => {
    if (l.startsWith('#')) return { header: l.replace(/^#+\s*/, '') };
    const [name = '', sub = '', m = ''] = l.split('|').map(x => x.trim());
    return { name, sub, mark: markOf(m) };
  });
}

const matAt = (u: number, v: number) => localAffine(u, v) as Mat;

function rowNodes(item: RowItem, i: number, t: number): Node | null {
  const r = rowIn(t, i);
  if (r.a <= 0) return null;
  const top = i * FLAT.pitch + r.dv, H = FLAT.rowH;
  const kids: Node[] = [];
  if ('header' in item) {
    kids.push(g([text(item.header, 0, 0, { fam: 'S', size: 27, weight: 700 }, '#3A3A3A', { cls: 'rowHeader' })], { m: matAt(24, top + 62) }));
    return g(kids, { a: r.a });
  }
  // card: white, a little more see-through toward the back (G 245 → 250 measured over the pink glass)
  const ca = (.86 + .03 * i).toFixed(3);
  kids.push(path(polyD(projRoundRect(0, top, FLAT.w, H, 12)), { fill: `rgba(255,255,255,${ca})`, cls: 'rowCard', vars: { '--a': ca } }));
  kids.push(g([rowIcon(iconOf(item.name))], { m: matAt(50, top + 50) }));
  kids.push(g([text(item.name, 0, 0, { fam: 'S', size: 33, weight: 700 }, '#6D6B6C', { cls: 'rowName' })], { m: matAt(98, top + 47) }));
  if (item.sub) {   // *…* = red (changiaodich: "-1.000.000đ *Đã chặn giao dịch*")
    const f: Font = { fam: 'S', size: 17.7, weight: 400 };
    kids.push(g(runsOf(item.sub, 0, f).map(r => text(r.text, r.x, 0, f, r.accent ? '#E5243B' : '#A19FA0', { cls: r.accent ? 'rowSub alert' : 'rowSub' })), { m: matAt(98, top + 76) }));
  }
  const mk = markIcon(item.mark);
  if (mk) kids.push(g([mk], { m: mul(matAt(556, top + 48), scaleAt(1.3, 0, 0)) }));
  return g(kids, { a: r.a });
}

/* ---------- badge (canonical px) ---------- */
const BADGE_ICON_W: Record<BadgeKind, number> = { fee: 118, toggle: 140, shield: 150 };   // icon block width incl. its margin

/** the pill: gradient face(s) + 2 px rim */
function badgeFace(face: string, theme: Theme): Node[] {
  const B = BADGE, kids: Node[] = [];
  if (theme === 'light') {
    kids.push(path(face, { fill: { lin: [B.x, 0, B.x + B.w, 0], stops: [[0, '#B71F6C'], [.55, '#C8297A'], [1, '#D9338A']] } }));
    kids.push(path(face, { fill: { lin: [0, B.y, 0, B.y + B.h], stops: [[0, 'rgba(255,255,255,.10)'], [.45, 'rgba(255,255,255,0)'], [1, 'rgba(60,0,30,.12)']] } }));
    kids.push(path(rrectD(B.x + 1, B.y + 1, B.w - 2, B.h - 2, B.r - 1), { stroke: 'rgba(255,225,245,.9)', lw: 2, cls: 'badgeRim' }));
  } else {
    kids.push(path(face, { fill: { lin: [0, B.y, 0, B.y + B.h], stops: [[0, 'rgba(200,196,198,.92)'], [1, 'rgba(150,146,148,.92)']] } }));
    kids.push(path(rrectD(B.x + 1, B.y + 1, B.w - 2, B.h - 2, B.r - 1), { stroke: 'rgba(255,255,255,.85)', lw: 2, cls: 'badgeRim' }));
  }
  return kids;
}

/** the icon at the pill's right end, centred at (ix, iy); null while the coin has not popped in */
function badgeIcon(kind: BadgeKind, t: number, theme: Theme, ix: number, iy: number): Node | null {
  if (kind === 'fee') {
    const c = coinIn(t);
    return c.s > 0 ? g([coinIcon(theme)], { m: mul([1, 0, 0, 1, ix, iy], mul(scaleAt(c.s * 1.16, 0, 0), rotAt(c.rot, 0, 0))) }) : null;
  }
  if (kind === 'toggle') return g([togglesIcon(toggleSwap(t))], { m: [1, 0, 0, 1, ix - 18, iy] });
  return g([shieldIcon()], { m: [1.18, 0, 0, 1.18, ix - 10, iy + 2] });   // changiaodich: shield ~110 px tall at (1535, 300)
}

function badgeNodes(v: Values, t: number, theme: Theme): Node | null {
  const b = badgeIn(t);
  if (b.a <= 0) return null;
  const B = BADGE, kind = badgeKindOf(v.badgeIcon), [l1 = '', l2 = ''] = lines(v.badge);
  const face = rrectD(B.x, B.y, B.w, B.h, B.r), kids: Node[] = badgeFace(face, theme);
  const ink = theme === 'light' ? '#FFFFFF' : '#5A2440';
  // text block: centred in the room left of the icon; rises inside the pill
  const iconW = BADGE_ICON_W[kind];
  const f1: Font = kind === 'fee' ? { fam: 'S', size: 37.2, weight: 700 } : { fam: 'S', size: 38, weight: 700 };
  const f2: Font = kind === 'fee' ? { fam: 'S', size: 28.3, weight: 400 } : { fam: 'S', size: 38, weight: 700 };
  const room = B.w - iconW - 20, w0 = Math.max(measureW(l1, f1.fam, f1.size, f1.weight), measureW(l2, f2.fam, f2.size, f2.weight));
  if (w0 > room - 12) { const k = (room - 12) / w0; f1.size *= k; f2.size *= k; }     // long text: shrink to the room left of the icon
  const tw = Math.min(w0, room - 12), tx = B.x + 16 + Math.max(0, (room - tw) / 2);
  const b1 = kind === 'fee' ? B.y + 72.3 : B.y + 66, b2 = kind === 'fee' ? B.y + 108 : B.y + 112;
  const [e1, e2] = b.text;
  kids.push(g([
    text(l1, tx, b1 + (1 - e1) * B.h * .6, f1, ink, { cls: 'badgeText', vars: { '--size': px(f1.size) } }),
    text(l2, tx, b2 + (1 - e2) * B.h * .6, f2, ink, { cls: f2.weight === 400 ? 'badgeText badgeThin' : 'badgeText', vars: { '--size': px(f2.size) } }),
  ], { clip: face }));
  const icon = badgeIcon(kind, t, theme, B.x + B.w - 82, B.y + 79);
  if (icon) kids.push(icon);
  const cx = B.x + B.w / 2, cy = B.y + B.h / 2;
  return g(kids, { a: b.a, m: mul([1, 0, 0, 1, 0, b.dy], scaleAt(b.s, cx, cy)) });
}

/* ---------- the whole frame ---------- */
type Colors = (typeof COLORS)[Theme];

/** background: light #FDEBF4; dark (bachkhoa3) black, greying to #181818 at its right edge (x 900 → 1920 there =
    canonical 953 → 1872; the dark render's faded edges were baked against the same ramp) */
function backgroundNode(S: Spec, theme: Theme, C: Colors): Node {
  const ds = S.sim.dark, gx = (c: number) => ds.k * c + ds.tx;
  return path(rectD(0, 0, S.W, S.H), theme === 'light' ? { fill: C.bg, cls: 'bg' } : { fill: { lin: [gx(953.4), 0, gx(1871.6), 0], stops: [[0, '#000000'], [1, '#181818']] } });
}

/** background bands (light): sine strips, colour ramping in toward the right */
function wavesNode(S: Spec): Node {
  const Wv = S.waves, d: string[] = [];
  const yc = (x: number) => Wv.y0 - Wv.amp * Math.cos(2 * Math.PI * (x - Wv.xMin) / Wv.lambda);
  const x0 = Wv.stops[0][0], n = Math.ceil((S.H + 2 * Wv.amp + Wv.period) / Wv.period);
  for (let k = -1; k <= n; k++) {
    let s = '';
    for (let x = x0; x <= S.W + 1; x += 16) s += `${s ? 'L' : 'M'}${x} ${(yc(x) + k * Wv.period - Wv.thick / 2).toFixed(2)}`;
    for (let x = S.W; x >= x0 - 1; x -= 16) s += `L${x} ${(yc(x) + k * Wv.period + Wv.thick / 2).toFixed(2)}`;
    d.push(s + 'Z');
  }
  const rgb = [1, 3, 5].map(i => parseInt(Wv.color.slice(i, i + 2), 16)).join(',');
  return path(d.join(''), { fill: { lin: [x0, 0, S.W, 0], stops: Wv.stops.map(([x, a]) => [(x - x0) / (S.W - x0), `rgba(${rgb},${a})`]) } });
}

/** dark: pink glow around the tray and badge (removed from the render, screen-blended over it) */
function glowNodes(t: number): Node[] {
  const gl = trayIn(t).a, bg = badgeIn(t).a, out: Node[] = [];
  if (gl > 0) out.push(path(rectD(900, 0, 1100, 1000), { blend: 'screen', cls: 'glow', fill: { rad: [1417, 560, 520], stops: [[0, `rgba(228,60,150,${(.42 * gl).toFixed(3)})`], [.55, `rgba(200,40,130,${(.2 * gl).toFixed(3)})`], [1, 'rgba(200,40,130,0)']] } }));
  if (bg > 0) out.push(path(rectD(1000, 0, 850, 560), { blend: 'screen', cls: 'glow', fill: { rad: [1417, 300, 330], stops: [[0, `rgba(228,60,150,${(.38 * bg).toFixed(3)})`], [1, 'rgba(228,60,150,0)']] } }));
  return out;
}

/** tray: clear glass rising from the frosted screen glass */
function trayNode(t: number, theme: Theme): Node | null {
  const tr = trayIn(t), tv0 = TRAY.vStart + (TRAY.v0 - TRAY.vStart) * tr.rise;
  if (tr.a > 0) {
    const tp = projRoundRect(TRAY.u0, tv0, TRAY.u1 - TRAY.u0, TRAY.v1 - tv0, TRAY.r, 6);
    return g([
      path(polyD(tp), { fill: theme === 'light' ? 'rgba(255,246,251,.30)' : 'rgba(255,225,240,.22)', cls: 'trayGlass' }),
      path(polyD(tp), { stroke: theme === 'light' ? 'rgba(255,255,255,.85)' : 'rgba(255,200,230,.9)', lw: 2.5, cls: 'trayRim' }),
    ], { a: tr.a });
  }
  return null;
}

/** phone group: render image + tray + rows + badge, under the camera, placed by the format's similarity */
function phoneNode(S: Spec, theme: Theme, v: Values, t: number): Node {
  const sim = S.sim[theme], cm = camera(t);
  const M: Mat = mul([sim.k, 0, 0, sim.k, sim.tx, sim.ty], [cm.sx, 0, 0, cm.sy, cm.tx, cm.ty]);
  const P = PHONE[S.phone[theme]], ps = P.sim;
  const toAsset: Mat = [1 / ps.k, 0, 0, 1 / ps.k, -ps.tx / ps.k, -ps.ty / ps.k];      // asset frame → canonical
  const group: Node[] = [g([{ t: 'img', key: 'phone_' + S.phone[theme], href: P.url, x: P.crop[0], y: P.crop[1], w: P.w, h: P.h }], { m: toAsset })];
  const add = (n: Node | null) => { if (n) group.push(n); };
  if (theme === 'dark') group.push(...glowNodes(t));
  add(badgeNodes(v, t, theme));             // the badge rises from behind the tray
  add(trayNode(t, theme));
  rowsOf(v.rows).forEach((it, i) => add(rowNodes(it, i, t)));
  const phone = g(group, { m: M });
  return S.card && theme === 'light' ? g([phone], { clip: roundPolyD(S.card, 12) }) : phone;
}

/** barcode bands (light) */
function barcodeNodes(B: Bands, t: number): Node[] {
  const tick = bandTick(t), out: Node[] = [];
  B.groups.forEach((gr, gi) => {
    const on = bandSolid(tick, gi, gr.rows), solid: string[] = [], tex: Node[] = [];
    on.forEach((s, i) => {
      const x = B.x + (i & 1) * B.cw, y = gr.y + (i >> 1) * B.ch;
      if (s) solid.push(rectD(x, y, B.cw, B.ch + .5));
      else tex.push({ t: 'img', key: 'bands', href: ASSETS.bands, x, y, w: B.cw, h: B.ch + .5, src: [27, 0, 27, 26] });   // texture cell = art (27, 0, 27×26)
    });
    out.push(g([...tex, path(solid.join(''), { fill: '#F78FBE', cls: 'bandOn' })], { a: gr.a }));
  });
  return out;
}

/** chip: opens from its centre, its text rising inside */
function chipNode(c: NonNullable<TextLayout['chip']>, t: number, C: Colors): Node | null {
  const e = chipOpen(t);
  if (e > 0) {
    const cx = c.x + c.w / 2, half = c.w / 2 * e, face = rrectD(c.x, c.top, c.w, c.h, 4);
    return g([
      g([path(face, { fill: C.chipA, cls: 'chipFace' }), path(stripesD(c.x, c.top, c.w, c.h, c.h * .264, c.h * .105, c.h * .228), { fill: C.chipB, cls: 'chipStripes' })], { clip: face }),
      g([text(c.text, c.textX, c.base + (1 - e) * c.h, c.font, '#FFFFFF', { cls: 'chipText', vars: { '--size': px(c.font.size) } })], { clip: face }),
    ], { clip: rectD(cx - half, c.top - 2, half * 2, c.h + 4) });
  }
  return null;
}

function lineNodes(rows: TLine[], t: number, C: Colors): Node[] {
  const out: Node[] = [];
  for (const l of rows) {
    const a = lineIn(t, l.t0);
    if (a.a <= 0) continue;
    const vars = { '--size': px(l.font.size) };
    out.push(g(l.runs.map(r => text(r.text, r.x, l.base + a.dy, l.font, r.accent ? C.accent : C.ink, { cls: r.accent ? `${l.cls} accent` : l.cls, vars })), { a: a.a }));
  }
  return out;
}

function ctaNode(c: NonNullable<TextLayout['cta']>, t: number, C: Colors): Node | null {
  const a = lineIn(t, c.t0);
  if (a.a > 0) {
    const y = c.top + a.dy, face = rrectD(c.x, y, c.w, c.h, 6), side = rrectD(c.x + 7, y + 8, c.w, c.h, 6);
    return g([
      g([path(side, { fill: '#FFFFFF', cls: 'ctaSide' }), path(stripesD(c.x + 7, y + 8, c.w, c.h, 9, 4.5, 0), { fill: C.cta, cls: 'ctaStripes' })], { clip: side }),
      path(face, { fill: C.cta, cls: 'ctaFace' }),
      path(rrectD(c.x + 4, y + 4, c.w - 8, c.h - 8, 4), { stroke: '#FFFFFF', lw: 2.5, cls: 'ctaRim' }),
      text(c.text, c.textX, c.base + a.dy, c.font, '#FFFFFF', { cls: 'ctaText', vars: { '--size': px(c.font.size) } }),
    ], { a: a.a });
  }
  return null;
}

/** footer: logo + optional badge image */
function footerNodes(S: Spec, theme: Theme, v: Values, footer: { w: number; h: number } | null, logoUrl: string): Node[] {
  const out: Node[] = [];
  if (logoUrl) {
    const lg = S.logo[theme], white = theme === 'dark' && logoUrl === DEFAULT_LOGO;
    out.push({ t: 'img', key: white ? 'logoWhite' : 'logo', href: white ? ASSETS.logoWhite : logoUrl, x: lg.x, y: lg.y, w: lg.w, h: lg.h });
  }
  if (footer && v.footer) {
    const F = S.footer[theme], w = footer.w * F.h / footer.h;
    out.push({ t: 'img', key: 'footer', href: v.footer, x: F.x, y: F.y, w, h: F.h });
  }
  return out;
}

export function buildScene(fmt: Fmt, v: Values, t: number, footer: { w: number; h: number } | null, logoUrl: string): Node[] {
  const S = SPECS[fmt], theme = themeOf(v), C = COLORS[theme], T = S.text[theme], out: Node[] = [];
  const add = (n: Node | null) => { if (n) out.push(n); };
  out.push(backgroundNode(S, theme, C));
  if (theme === 'light') out.push(wavesNode(S));
  out.push(phoneNode(S, theme, v, t));
  if (S.bands && theme === 'light') out.push(...barcodeNodes(S.bands, t));
  // left text
  const L = textLayout(T, v);
  if (L.chip) add(chipNode(L.chip, t, C));
  out.push(...lineNodes(L.lines, t, C));
  if (L.cta) add(ctaNode(L.cta, t, C));
  out.push(...footerNodes(S, theme, v, footer, logoUrl));
  return out;
}
