/* "Mo Kudos 2025" recap (SUPPORT/kudos.mp4, 1920×1080, 25 fps) — px measured on its frames. Shared by the Design
   (Scene.tsx) and Render (canvas.ts) versions.
   Pieces: flat pink background + soft white wave stripes on the right (plate cropped from the clip), "3 Bands" strip on the
   right edge, footer (momo logo + Kudos badge), text column on the left (Display headline, Sans subline, pink lines,
   striped chips), notched card on the right (list of names). */
import { FD, FS } from '../../scenes/_kit/canvas';
import { cubicBezier, ph } from '../../scenes/_kit/anim';
import { recolorUrl } from '../../scenes/_kit/recolor';
import { palette } from '../../scenes/_banner/layout';
import type { Values } from './config';

export const W = 1920, H = 1080;
export const BG = '#FDEBF4', INK = '#000000', PINK = '#EA3C95';
export const CHIP_A = '#EA3C95', CHIP_B = '#95005F';     // chip face + its "/" stripes
export const ASSET = {
  plate: '/momo/kudos/bg.webp',          // 720×1080 at (1200, 0): the wave stripes (left of it the bg is flat)
  footer: '/momo/kudos/footer.png',      // 430×114 at (95, 908): momo logo + "Kudos" badge (the source's; the footer input defaults to a placeholder)
  bandTex: '/momo/kudos/band-tex.png',   // 27×26 "mo mo" texture cell of the bands (alpha solved from 2 backgrounds)
};
/* BG, PLATE, FOOTER, BANDS are mirrored in scene.module.css (.bg, .plate, .footer, .bands / .cell / .solid / .tex) */
export const PLATE = { x: 1200, y: 0, w: 720, h: 1080 };
export const FOOTER = { x: 95, y: 908, w: 430, h: 114 };
/** bands: 54×947 at (1805, 69), 3 groups of 2×8 cells; solid cells / texture colour #F489B9 */
export const BANDS = { x: 1805, y: 69, cw: 27, ch: 211 / 8, groups: [0, 368, 736], solid: '#F489B9' };
/** the backdrop in the clip's colour set (_banner THEMES): flat background, the plate's waves and the bands' "mo mo"
    texture recoloured (recolor.ts: #FDEBF4 → #FAD8E8 waves → the set's bg → soft; one-colour texture → band), solid
    band cells (band) — the source's own pinks (no recolouring) for the Hồng set; + the accents: pink rows, chips (accent + flash stripes), confetti */
export const PLATE_DARK = '#FAD8E8';
export function kudosLook(theme: string) {
  if (!theme || theme === 'hong') return { bg: BG, solid: BANDS.solid, plate: ASSET.plate, bandTex: ASSET.bandTex, pink: PINK, chipA: CHIP_A, chipB: CHIP_B, confetti: '#DA3A9C' };
  const p = palette(theme), bg = p.bg, solid = p.band;
  return {
    bg, solid, pink: p.accent, chipA: p.accent, chipB: p.flash, confetti: p.accent,
    plate: recolorUrl({ src: ASSET.plate, from: [BG, PLATE_DARK], to: [bg, p.soft] }),
    bandTex: recolorUrl({ src: ASSET.bandTex, from: [BANDS.solid, BANDS.solid], to: [solid, solid] }),
  };
}
export type KudosLook = ReturnType<typeof kudosLook>;
/** text rows in a look: the pink rows (*…*, the list's big title) take its pink */
export const linesIn = (lines: TLine[], look: KudosLook) => look.pink === PINK ? lines : lines.map(l => l.color === PINK ? { ...l, color: look.pink } : l);

/* ---------- fonts ---------- */
export type Fam = 'D' | 'S';
export const fontOf = (fam: Fam, size: number, weight = 400) => `${weight} ${size}px ${fam === 'D' ? FD : FS}`;
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, fam: Fam, size: number, weight = 400) { mctx!.font = fontOf(fam, size, weight); return mctx!.measureText(text).width; }
/** CSS line box with line-height = ascent + descent: the baseline is `asc` below its top */
export function lineBox(fam: Fam, size: number, weight = 400) {
  mctx!.font = fontOf(fam, size, weight);
  const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/* ---------- text column ----------
   x 95 (pen origin) for every line. Measured:
   list   "Top 10" Display 104.5 at 215.5 · Display 68.6 at 300.5, 385.5 (85 apart) · Sans 62.6 at +74
   A line in *…* is pink; […] is a chip (Display 0.926·size, white on stripes). */
export const TEXT_X = 95;
export type Group = { fam: Fam; size: number; pitch: number; gap: number; base0: number; color?: string };
export const LIST_TITLE: Group = { fam: 'D', size: 104.5, pitch: 104.5, gap: 104.5, base0: 215.5, color: PINK };
export const LIST_HEAD: Group = { fam: 'D', size: 68.6, pitch: 85, gap: 85, base0: 204.5 };
export const LIST_SUB: Group = { fam: 'S', size: 62.6, pitch: 75, gap: 74, base0: 204.5 };

/** chip ("Quý 4", "năm 2025" at 87.5 px): text 81 px on the line's baseline, box 96 tall from base − 73, 15.5 px padding,
    16 px from the words around it, radius 5; stripes period 32 (along x + y), dark 11.5, anchored to the frame */
const CHIP = { size: 81 / 87.5, h: 96 / 87.5, up: 73 / 87.5, pad: 15.5 / 87.5, gap: 16 / 87.5 };
export const CHIP_STRIPES = { period: 32, dark: 11.5, origin: 6, radius: 5 };   // dark where (X + Y − 6) mod 32 < 11.5; radius = .chip (scene.module.css)
export type Chip = { x: number; top: number; w: number; h: number; text: string; textX: number; size: number; phase: number };
export type Run = { x: number; text: string };
export type TLine = { i: number; fam: Fam; size: number; base: number; color: string; runs: Run[]; chips: Chip[] };

const rows = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/** = s.split(/(\[[^\]]*\])/) without a backtracking regex: text, "[…]", text, … ("[" pairs with the first "]" after it) */
function splitChips(s: string): string[] {
  const out: string[] = [];
  let p = 0;
  for (;;) {
    const a = s.indexOf('[', p), b = a < 0 ? -1 : s.indexOf(']', a + 1);
    if (b < 0) break;
    out.push(s.slice(p, a), s.slice(a, b + 1));
    p = b + 1;
  }
  out.push(s.slice(p));
  return out;
}

/** pen of a line being laid out: x advances over runs and chips */
type Pen = { g: Group; base: number; x: number; prevChip: boolean; runs: Run[]; chips: Chip[] };
function putChip(pen: Pen, inner: string) {
  const text = inner.trim();
  if (!text) return;
  const g = pen.g, base = pen.base, gap = g.size * CHIP.gap, cs = g.size * CHIP.size;
  if (pen.runs.length || pen.prevChip) pen.x += gap;
  const x = pen.x;
  const w = measure(text, 'D', cs) + 2 * g.size * CHIP.pad, top = base - g.size * CHIP.up;
  const P = CHIP_STRIPES.period, phase = (((CHIP_STRIPES.origin - x - top) % P) + P) % P;
  pen.chips.push({ x, top, w, h: g.size * CHIP.h, text, textX: x + g.size * CHIP.pad, size: cs, phase });
  pen.x += w; pen.prevChip = true;
}
function putRun(pen: Pen, part: string) {
  const text = part.trim();
  if (!text) return;
  const g = pen.g, gap = g.size * CHIP.gap;
  if (pen.prevChip) pen.x += /^[:;,.!?…)]/.test(text) ? 0 : gap;
  pen.runs.push({ x: pen.x, text });
  pen.x += measure(text, g.fam, g.size); pen.prevChip = false;
}

function lineOf(src: string, i: number, g: Group, base: number): TLine {
  let s = src, color = g.color ?? INK;
  const star = s.match(/^\*(.*)\*$/);
  if (star) { s = star[1].trim(); color = PINK; }
  const pen: Pen = { g, base, x: TEXT_X, prevChip: false, runs: [], chips: [] };
  for (const part of splitChips(s)) {
    const c = part.match(/^\[(.*)\]$/);
    if (c) putChip(pen, c[1]);
    else putRun(pen, part);
  }
  return { i, fam: g.fam, size: g.size, base, color, runs: pen.runs, chips: pen.chips };
}

/** the text column: groups of rows (e.g. title / headline / subline), revealed top to bottom (i) */
export function textLines(groups: [Group, string][]): TLine[] {
  const out: TLine[] = [];
  let base = 0;
  for (const [g, text] of groups) rows(text).forEach((r, j) => {
    const step = j ? g.pitch : g.gap;
    base = out.length ? base + step : g.base0;
    out.push(lineOf(r, out.length, g, base));
  });
  return out;
}

/* ---------- card: notched shape, measured on the list / photo slides ----------
   right part from y 61.5, left part (x < 1142) from y 96; right edge 1829.5 above y 343, 1861.5 below; bottom 1017.5,
   lower-left part (x < 1058) ends at 976.5. Corners r 12, the step's outer corner r 20, inner corners r 10.
   D: the left side slides right (exit / return): left edge +D, both steps +k·D (k 0.9: the notches narrow, 182 → 120 px;
   k 1 for the page-flip stretch to the left) · dy: the top edge comes down (the card grows up from the bottom). */
export const CARD = { x0: 960, x1: 1861.5, xr: 1829.5, ys: 343, top: 61, topL: 96, step: 1142, bot: 1018, botL: 977, stepB: 1058 };
export type Pt = [number, number, number];   // x, y, corner radius
export function cardPts(D = 0, dy = 0, k = .9): Pt[] {
  const C = CARD, L = C.x0 + D, S = C.step + k * D, B = C.stepB + k * D;
  const tr = C.top + dy, tl = C.topL + dy;
  if (tr >= C.bot - 1) return [];
  const p: Pt[] = [[S, tr, 20]];
  if (tr < C.ys - 1) p.push([C.xr, tr, 12], [C.xr, C.ys, 10], [C.x1, C.ys, 12]); else p.push([C.x1, tr, 12]);
  p.push([C.x1, C.bot, 12]);
  if (tl < C.botL - 1) p.push([B, C.bot, 12], [B, C.botL, 10], [L, C.botL, 12], [L, tl, 12], [S, tl, 10]);
  else if (tl < C.bot - 1) p.push([B, C.bot, 12], [B, tl, 12], [S, tl, 10]);
  else p.push([S, C.bot, 12]);
  return p;
}
/** rounded polygon (convex and concave corners, radius per corner, clamped to half the edges) as SVG path data */
export function roundPath(P: Pt[], ox = 0, oy = 0) {
  const n = P.length, f = (v: number) => +v.toFixed(2);
  if (n < 3) return '';
  let d = `M${f((P[n - 1][0] + P[0][0]) / 2 + ox)} ${f((P[n - 1][1] + P[0][1]) / 2 + oy)}`;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n];
    const li = Math.hypot(p[0] - a[0], p[1] - a[1]), lo = Math.hypot(b[0] - p[0], b[1] - p[1]);
    if (li < 1e-6 || lo < 1e-6) continue;
    const rr = Math.min(p[2], li / 2, lo / 2);
    const din = [(p[0] - a[0]) / li, (p[1] - a[1]) / li], dout = [(b[0] - p[0]) / lo, (b[1] - p[1]) / lo];
    const sweep = din[0] * dout[1] - din[1] * dout[0] > 0 ? 1 : 0;
    d += ` L${f(p[0] - din[0] * rr + ox)} ${f(p[1] - din[1] * rr + oy)} A${f(rr)} ${f(rr)} 0 0 ${sweep} ${f(p[0] + dout[0] * rr + ox)} ${f(p[1] + dout[1] * rr + oy)}`;
  }
  return d + ' Z';
}

/* ---------- names on the card ----------
   NAME: Sans 700 40 px, (username): Sans 400 40 px 49 px lower; bullet Ø15 at text x − 36, 14.5 above the name baseline.
   Items fill y 188 (first cap top) … 926 (last username bottom): 5 items → 163 px apart (6 items 133); fewer items keep
   163 and stay centred. The block (bullet → widest text) is centred on the card (x 1410.5). */
/* size / bulletR mirrored in scene.module.css (.name, .user, .bullet) */
export const NAMES = { size: 40, userDy: 49, bulletR: 7.5, bulletDx: -36, bulletUp: 14.5, cap: 30.4, below: 8, y0: 188, y1: 926, pitch: 163.2, cx: 1410.5 };
export type Person = { name: string; user: string };
export function parseNames(s: string): Person[] {
  return rows(s).map(l => { const [name, user = ''] = l.split('|'); return { name: name.trim(), user: user.trim() }; }).filter(p => p.name && !/^-+$/.test(p.name));
}
export const userText = (p: Person) => p.user ? `(${p.user})` : '';
export type Item = Person & { base: number };
export function pageLayout(people: Person[]) {
  const N = NAMES, n = people.length, itemH = N.cap + N.userDy + N.below;
  const pitch = n > 1 ? Math.min(N.pitch, (N.y1 - N.y0 - itemH) / (n - 1)) : 0;
  const top = (N.y0 + N.y1) / 2 - (itemH + pitch * (n - 1)) / 2;
  const wMax = Math.max(0, ...people.map(p => Math.max(measure(p.name, 'S', N.size, 700), measure(userText(p), 'S', N.size))));
  const x = N.cx + (N.bulletR - N.bulletDx - wMax) / 2;   // text x: block = bullet left (x − 43.5) … widest text
  const items: Item[] = people.map((p, j) => ({ ...p, base: top + N.cap + j * pitch }));
  return { x, items };
}
/** s split at its "---" lines (a line, not the first, that trims to 3+ dashes) — the names of each chunk are the same as
    with s.split(/\n\s*-{3,}\s*(?=\n|$)/), without a backtracking regex */
function pageChunks(s: string): string[] {
  const chunks: string[][] = [[]];
  s.split('\n').forEach((l, i) => {
    if (i && /^-{3,}$/.test(l.trim())) chunks.push([]);
    else chunks[chunks.length - 1].push(l);
  });
  return chunks.map(c => c.join('\n'));
}
/** pages of names: split at "---" lines when there are any, else every `per` names */
export function namePages(s: string, per: number): Person[][] {
  const chunks = pageChunks(s);
  if (chunks.length > 1) return chunks.map(parseNames).filter(p => p.length);
  const people = parseNames(s), out: Person[][] = [];
  for (let i = 0; i < people.length; i += Math.max(1, per)) out.push(people.slice(i, i + Math.max(1, per)));
  return out;
}

/* ---------- motion ----------
   Pure functions of the scene time t (s), read by both versions. Times measured at 25 fps:
   a new slide is a hard cut (t = 0 is its first frame); every piece pops in one frame after its curve starts, already
   moving (the keys sit half a frame before the cut in the clip).
   text   rows 0.08 s apart, each rises 85 px over 0.46 s, cubic-bezier(.3,.1,0,1), from t = −0.04 + 0.08·i
   chip   opens from its centre (width 0 → 1, cubic-bezier(.3,.2,0,1), 0.46 s) with its row, shown a frame after the row
   card   grows up from the bottom: top edge 910 px lower → 0, cubic-bezier(.4,.1,0,1), 0.54 s from −0.08   (12.96 s)
          or comes back from the right edge: left side +689 → 0, cubic-bezier(.2,.2,0,1), 0.58 s from −0.01   (20.72 s);
          leaves: left side 0 → +690 (only 211 px left at the edge), cubic-bezier(.9,.02,.8,.6), 0.36 s; names stay
   names  0.2 s apart, slide 246.5 px from the right, cubic-bezier(.3,.2,0,1), 0.46 s; a page leaves together: −235 px,
          cubic-bezier(.3,0,.5,.8), cut after 0.24 s, the card's left side stretching 144 px left and back; next page
          0.36 s later
   confetti  a seeded burst per page (+0.04 s), up to y ≈ 550 in ~0.6 s left of the card, mostly gone after ~1 s,
          behind the card (particles are random in the clip: density / height / colour #DA3A9C matched, not positions) */
export const FRAME = .04;
const textE = cubicBezier(.3, .1, 0, 1), inE = cubicBezier(.3, .2, 0, 1), growE = cubicBezier(.4, .1, 0, 1);
const backE = cubicBezier(.2, .2, 0, 1), exitE = cubicBezier(.9, .02, .8, .6), outE = cubicBezier(.3, 0, .5, .8);
const shown = (t: number, s: number) => t >= s + FRAME - 1e-6;

/* ---------- text column ---------- */
export const rowStart = (i: number) => -.04 + .08 * i;
/** row i: null = not yet, else its offset below the rest position */
export const rowRise = (t: number, i: number) => shown(t, rowStart(i)) ? 85 * (1 - textE(ph(t, rowStart(i), .46))) : null;
/** chip on row i: open 0..1 (0 = hidden) */
export const chipOpen = (t: number, i: number) => t >= rowStart(i) + 2 * FRAME - 1e-6 ? inE(ph(t, rowStart(i) + .01, .46)) : 0;

/* ---------- card ---------- */
export type Entry = 'len' | 'phai';
/** config text: "lên" (grow from the bottom) / "phải" (back from the right edge) */
export const entryOf = (s: string): Entry => /^\s*(ph|right)/i.test(s) ? 'phai' : 'len';
export const PARK = 689;
/** card in: dy = top edge offset (grow), D = left side offset (from the right edge) */
export function cardIn(t: number, entry: Entry) {
  if (entry === 'len') return { dy: 910 * (1 - growE(ph(t, -.08, .54))), D: 0 };
  return { dy: 0, D: PARK * (1 - backE(ph(t, -.01, .58))) };
}
export const EXIT_DUR = .36;
export const cardOut = (t: number, at: number) => t < at ? 0 : 690 * exitE(ph(t, at, EXIT_DUR));
/** what is inside a card coming back lags behind its left edge: 0.82 of the offset (photo measured on its QR box) */
export const CONTENT_K = .82;

/* ---------- list pages ---------- */
export const NAME_STEP = .2, NAME_DX = 246.5;
export function listTimes(entry: Entry, nPages: number, pageDur: number) {
  const first = entry === 'len' ? .16 : .24;                       // first name of page 1 starts (12.96 + 0.16 / 20.72 + 0.24)
  const starts = Array.from({ length: nPages }, (_, p) => first + p * pageDur);
  const exit = starts[nPages - 1] + pageDur + .04;                  // card leaves (7.40 s for 2 pages of 3.6 s)
  return { starts, exit, end: exit + EXIT_DUR };
}
/** name j of a page starting at s0 (leaving at out, or never): null = hidden, else its x offset */
export function nameDx(t: number, s0: number, j: number, out: number | null) {
  const s = s0 + j * NAME_STEP;
  if (!shown(t, s)) return null;
  if (out !== null && t >= out) return t >= out + .24 - 1e-6 ? null : -235 * outE(ph(t, out, .28));
  return NAME_DX * (1 - inE(ph(t, s, .46)));
}
export const pageOut = (start: number, pageDur: number) => start + pageDur - .36;
/** while a page leaves, the card's left side reaches 144 px further left (1 − (1 − u)^2.6 over 0.2 s), holds, and springs
    back with cubic-bezier(.8,.05,.2,1) over 0.4 s from +0.22 (16.36 – 16.92 s) — returns that (negative) offset */
const backS = cubicBezier(.8, .05, .2, 1);
export const pageStretch = (t: number, out: number) => t < out ? 0 : -144 * (1 - (1 - ph(t, out, .2)) ** 2.6) * (1 - backS(ph(t, out + .22, .4)));

/* ---------- confetti: one seeded burst per page, from the bottom between the footer and the card, drawn over the card ---------- */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
type Bit = { life: number; d: number; x0: number; y0: number; vx: number; vy: number; k: number; vt: number; amp: number; fq: number; ph: number; r0: number; spin: number; flip: number; w: number; h: number; a: number };
const BITS: Bit[] = (() => {
  const r = rng(2025), out: Bit[] = [];
  for (let i = 0; i < 210; i++) {
    const near = i < 130, slow = r() < .2;                           // most from x 580–880, the rest behind the card; a few linger
    out.push({
      life: slow ? 9 : .45 + r() * .3,                             // most fade out 0.45–1 s into the burst, the slow ones fall off
      d: r() * .35, x0: near ? 580 + r() * 300 : 980 + r() * 940, y0: 1095 + r() * 40,
      vx: near ? -300 + r() * 750 : -300 + r() * 600, vy: -(1400 + 1200 * r() ** 2), k: 2.7 + r() * .6, vt: slow ? 250 + r() * 100 : 500 + r() * 250,
      amp: 6 + r() * 22, fq: 2 + r() * 4, ph: r() * 6.28, r0: r() * 6.28, spin: (r() < .5 ? -1 : 1) * (1.5 + r() * 6), flip: 3 + r() * 7,
      w: 11 + r() * 8, h: 7 + r() * 5, a: r() < .25 ? .35 + r() * .3 : .8 + r() * .2,
    });
  }
  return out;
})();
export const CONFETTI = '#DA3A9C';   // = .piece in scene.module.css
export type Piece = { x: number; y: number; w: number; h: number; rot: number; sy: number; a: number };
/** pieces of the burst started at t0 (seconds since the burst: rise with drag, then a slow fluttering fall) */
export function confetti(t: number, t0: number): Piece[] {
  const out: Piece[] = [];
  for (const b of BITS) {
    const u = t - t0 - b.d;
    if (u <= 0) continue;
    const e = 1 - Math.exp(-b.k * u);
    const y = b.y0 + b.vt * u + (b.vy - b.vt) * e / b.k;
    if (y > 1110 && u > .3) continue;
    const x = b.x0 + b.vx * e / b.k + b.amp * Math.sin(b.fq * u + b.ph) * Math.min(1, u * 1.5);
    const a = b.a * (1 - Math.min(1, Math.max(0, (t - t0 - b.life) / .25)));   // life counted from the burst
    if (a <= 0) continue;
    out.push({ x, y, w: b.w, h: b.h, rot: b.r0 + b.spin * u, sy: Math.cos(b.flip * u + b.ph), a });
  }
  return out;
}
export const confettiStart = (pageStart: number) => pageStart + .04;

/* ---------- bands: cells change every 0.187 s (3 changes per 0.56 s), the 3 groups share a pattern ---------- */
export const bandTick = (t: number) => Math.max(0, Math.floor((t - .01) / (.56 / 3))) + 1;

/* ---------- timeline of the list scene from its values — shared by Scene.tsx and canvas.ts ---------- */
export const num = (s: string, d: number, lo: number, hi: number) => { const n = parseFloat(s); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function listPlan(v: Values) {
  const entry = entryOf(v.entry), T = num(v.pageDur, 3.6, 1, 30);
  const pgs = namePages(v.names, Math.round(num(v.perPage, 5, 1, 8)));
  const n = Math.max(1, pgs.length), times = listTimes(entry, n, T);
  return { entry, T, pgs, ...times, bursts: times.starts.map(confettiStart) };
}
export const listDuration = (v: Values) => listPlan(v).end;

export function listFrame(v: Values, t: number) {
  const P = listPlan(v);
  const lines = textLines([[LIST_TITLE, v.title], [LIST_HEAD, v.headline], [LIST_SUB, v.sub]]);
  const cin = cardIn(t, P.entry), leaving = t >= P.exit, last = P.pgs.length - 1;
  const stretch = P.starts.slice(0, last).reduce((s, s0) => s + pageStretch(t, pageOut(s0, P.T)), 0);
  const card = {   // content follows the card in (0.82×), stays put on the way out
    dy: cin.dy, D: leaving ? cardOut(t, P.exit) : cin.D + stretch, k: stretch ? 1 : .9, dx0: leaving ? 0 : CONTENT_K * cin.D,
  };
  const pages = P.pgs.map((people, p) => {
    const s0 = P.starts[p], out = p < last ? pageOut(s0, P.T) : null;
    return { ...pageLayout(people), s0, out, on: t >= s0 && (out === null || t < out + .3) };
  });
  return { P, lines, card, pages };
}
