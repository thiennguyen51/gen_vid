/* howto-end: howto.mp4 17.64 – 24 s: what is on screen when (endAt, both versions); the Render version's op list is
   in canvas.ts. Below: the clip's layout, its motion and the geometry both versions draw.
   0 s: envelope pops at the panel centre while the panel grows to full width (0.02 s, 0.44 s), a paper plane flies in
   from the left (3075 px/s), the envelope lands on it and both climb out to the right.
   1.16 s: wide picture. 2.68 s: panel shrinks back (from 2.70 s), headline 1 rows at +.16 / +.32 / +.44 s, handwritten
   words wiped in (58 % at once, the rest over 0.65 s). 4.16 s: headline 2, rows at 0 / .16 / .28 s (52.7 %, 0.8 s). */
import { EASE, clamp, cubicBezier, mix, ph } from '../../scenes/_kit/anim';
import { FD, FS } from '../../scenes/_kit/canvas';
import { bandPattern } from '../../scenes/_momo/motion';
import { recolorUrl } from '../../scenes/_kit/recolor';
import { palette } from '../../scenes/_banner/layout';
import type { Values } from './config';

/* ---------- layout ----------
   "Góp ý MoMo" how-to clip (SUPPORT/howto.mp4, 1920×1080, 25 fps) — layout measured on its frames.
   Frame: light-green background with waves (bg.webp, logo baked in), an illustration panel on the right with two
   notched corners (the bottom-left one wraps the logo when the panel grows to full width), the pink "3 Bands" barcode
   on the panel's right edge. Text column on the left: headlines (Display, with handwritten Signature words in green),
   or a green striped chip + description (Sans bold). */
export const ASSET = {
  bg: '/momo/howto/bg.webp',              // f 3.60 (text cleared at the cut), panel area flattened
  sunburst: '/momo/howto/sunburst.webp',  // f 18.72, clean full-width panel (1757×970, rays centred at (905, 485))
};

/* ---------- colours (sampled) ---------- */
export const INK = '#000000';
export const FLASH = '#FF4A9A';           // every new text line starts pink and turns black (extrapolated to the start)
export const SCRIPT = '#6AB43A';          // handwritten words (CSS .script)
export const PANEL_FILL = '#D4EBB9';      // CSS .panelFill
export const BAND = { x: 1812, cw: 26.5, ch: 27.1, rows: 8, groups: [55, 433, 812], solid: '#F78FBE', tex: 'rgba(247,143,190,.55)' };   // CSS .solid / .tex

/* ---------- panel: x0 → 1865, y 55 → 1025, notches top-left (w × h) and bottom-left; corners r 10 ---------- */
export const PANEL = {
  top: 55, bottom: 1025, right: 1865, r: 10,
  narrow: { x: 921.5, tl: [48, 42.5], bl: [58, 57] },     // cover / step / end slides
  full: { x: 55, tl: [67.5, 43], bl: [160.5, 156.5] },    // end transition: wraps the logo
};
/** illustration rect inside the narrow panel (the band strip 1812–1865 shows the panel fill); whole px, drawn 1:1 */
export const ILL = { x: 922, y: 55, w: 890, h: 970 };      // CSS .ill
export const WIDE = { x: 55, y: 55, w: 1757, h: 970 };     // CSS .wide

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
/** text spec: column x, ink top of the first line, max width (shrinks every size), sizes and line pitch */
export type HeadSpec = {
  x: number; top: number; maxW: number;
  head: number; script: number; pitch: number;          // Display size, Signature size, baseline → baseline
  sub: number; subWeight: number; subGap: number; subPitch: number;
};
// "Bạn có / đề xuất hay / giúp MoMo / hoàn thiện hơn?": 'MoMo' 305 px wide, baselines 129.5 / 250 / 363.5 / 478.5;
// end slides: ink top 54, "MoMo lắng nghe" shrinks to the column (×0.957), sub "Để cải tiến…" 110 below.
// Handwritten words sit closer than a Signature space: 0.58 space between them.
export const HEAD: HeadSpec = { x: 52.5, top: 52.5, maxW: 836, head: 97.5, script: 99, pitch: 116.8, sub: 70.4, subWeight: 700, subGap: 114, subPitch: 80 };
export const SCRIPT_SPACE = .58;

/** "a *b* c" → runs; text between * is handwritten */
function segments(line: string) {
  return line.split('*').map((s, i) => ({ text: s, script: i % 2 === 1 })).filter(s => s.text.length);
}
const lines = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/** headline rows (one per line, *script* words in Signature) then sub rows (Sans); delays from `delays` (last one repeats) */
export function headBlock(S: HeadSpec, headline: string, sub: string, delays: number[]): Line[] {
  const hl = lines(headline).map(segments), sl = lines(sub);
  /** runs of a row at scale k; handwritten words placed one by one with a narrower space */
  const place = (segs: { text: string; script: boolean }[], k: number) => {
    let x = S.x; const runs: Run[] = [];
    for (const s of segs) {
      if (!s.script) { const size = S.head * k, font = fontOf('D', size), w = measure(s.text, font).w; runs.push({ text: s.text, font, fam: 'D', size, x, w, script: false, color: INK }); x += w; continue; }
      const size = S.script * k, font = fontOf('G', size), sp = measure(' ', font).w * SCRIPT_SPACE;
      s.text.split(' ').forEach((word, j, all) => {
        if (word) { const w = measure(word, font).w; runs.push({ text: word, font, fam: 'G', size, x, w, script: true, color: SCRIPT }); x += w; }
        if (j < all.length - 1) x += sp;
      });
    }
    return { runs, w: x - S.x };
  };
  const widest = Math.max(1, ...hl.map(l => place(l, 1).w), ...sl.map(l => measure(l, fontOf('S', S.sub, S.subWeight)).w));
  const k = Math.min(1, S.maxW / widest);
  const out: Line[] = [];
  let base = 0;
  hl.forEach((segs, i) => {
    const { runs } = place(segs, k);
    base = i === 0 ? S.top + Math.max(...runs.map(r => measure(r.text, r.font).asc)) : base + S.pitch * k;
    out.push({ runs, base, delay: delays[Math.min(i, delays.length - 1)] });
  });
  sl.forEach((t, j) => {
    const size = S.sub * k, font = fontOf('S', size, S.subWeight), gap = j === 0 ? S.subGap : S.subPitch;
    base = out.length === 0 && j === 0 ? S.top + measure(t, font).asc : base + gap * k;
    out.push({ runs: [{ text: t, font, fam: 'S', size, x: S.x, w: measure(t, font).w, script: false, color: INK }], base, delay: delays[Math.min(out.length, delays.length - 1)] });
  });
  return out;
}

/* ---------- motion ----------
   Motion of the howto clip (25 fps reads, times in s after the cut that starts a slide). Pure functions of t. */

/** the text "in" curve: rows rise 40 px and the chip opens from its centre along it — fitted on the chip width
    (.286 .589 .742 .835 .897 .939 .969 .986 .997 at +0.04 s steps): cubic-bezier(.1, .4, .1, 1), 0.39 s, from +0.016 s */
export const IN = cubicBezier(.1, .4, .1, 1);
export const IN_D = .39, IN_LAG = .016, RISE = 40;
export const inAt = (t: number, t0: number, d = IN_D) => IN(ph(t, t0 + IN_LAG, d));

/** a text row shown at T: 40 px below, rising; pink (#FF4A9A) → black linearly over 0.27 s from T − 0.02 */
export function rowIn(t: number, T: number, rise = RISE, flash = FLASH) {
  if (t < T - 1e-6) return null;
  return { dy: rise * (1 - inAt(t, T)), color: mix(flash, INK, clamp((t - T + .02) / .27)) };
}

/** handwritten words: wiped in left → right; the first `a` of the width shows at once, the rest over d (cubic out) —
    Q "đề xuất hay" a .627 d .8 · "lắng nghe" .58 .65 · "Ý tưởng hay" .527 .8 */
export const scriptWipe = (t: number, T: number, a: number, d: number) => (t < T - 1e-6 ? 0 : a + (1 - a) * EASE.out.fn(ph(t, T, d)));

/** panel grow / shrink (left edge 921.5 ↔ 55): fitted cubic-bezier(.1, .6, .15, 1) over 0.44 s (17.66 s / 20.34 s) */
export const PANEL_EASE = cubicBezier(.1, .6, .15, 1);
export const panelMove = (t: number, t0: number) => PANEL_EASE(ph(t, t0, .44));

/** bands: a new pattern every 0.19 s, 9 changes then a hold (1.9 s cycle) — the clip changes at 0.36 + 1.9 n + 0.19 k */
export function bandCells(tSrc: number) {
  const u = tSrc - .36 + 1.9 * 4, c = Math.floor(u / 1.9), k = c * 9 + Math.min(8, Math.floor((u - c * 1.9) / .19));
  return [bandPattern(k, 0), bandPattern(k, 1), bandPattern(k + 3, 1)];
}

/* ---------- end (17.64 s) ---------- */
export const END = {
  grow: .02,          // panel grows 17.66
  team: 1.16,         // 18.80 team picture (full width)
  listen: 2.68,       // 20.32 "MoMo lắng nghe": panel shrinks from 20.34
  gift: 4.16,         // 21.80 "Ý tưởng hay"
  dur: 6.36,
};
/** plane: crosses at 3075 px/s (tip at 198 px at 17.96 s), climbs from 18.14 s (top 512 → 450 at 18.32 → 324 at 18.52) */
export function planeAt(t: number) {
  const T = t + 17.64, c = Math.max(0, T - 18.14);
  return { x: 100 + 3075 * (T - 18.12), y: 500 - (209 * c + 751 * c * c) };
}
/** envelope: pops at the panel centre (17.595 s, scale with IN over 0.33 s), drifts 20 px left, then (18.16 – 18.32 s)
    shrinks to ×0.57 into its seat in the plane (290, 110 from the plane picture's corner) and flies with it */
export const SEAT = { dx: 290, dy: 110, s: .57 };
export function envelopeAt(t: number, cx: number) {
  const T = t + 17.64, pl = planeAt(t), k = EASE.inOut.fn(ph(T, 18.16, .16));
  const own = { x: cx - 5 - 250 * clamp(T - 18.08, 0, .08), y: 521 }, seat = { x: pl.x + SEAT.dx, y: pl.y + SEAT.dy };
  return { s: IN(ph(T, 17.595, .33)) * (1 - (1 - SEAT.s) * k), x: own.x + (seat.x - own.x) * k, y: own.y + (seat.y - own.y) * k };
}
/** the plane's front (lower) wing, in plane-picture px: drawn again over the seated envelope */
export const PLANE_WING: [number, number][] = [[133, 203], [592, 190], [198, 358], [146, 300], [138, 250]];

/* ---------- path data, picture sizes ---------- */
export const rectD = (x: number, y: number, w: number, h: number) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
export const polyD = (P: [number, number][]) => P.map(([x, y], i) => `${i ? 'L' : 'M'}${+x.toFixed(2)} ${+y.toFixed(2)}`).join('') + 'Z';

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

/** the illustration follows the panel centre while the panel grows / shrinks (g): its shift from ILL.x (.ill --dx) */
export const illDx = (g: number) => Math.round(panelCx(g) - panelCx(0));

/* ---------- text ---------- */
/** a row on screen: baseline y, colour of its plain runs, and its handwritten runs with their wipe clip (frame coords) */
export type RowAt = { y: number; color: string; runs: Run[]; script: Run[]; clip: string };
/** rows shown from S + delay (rise + pink → black); handwritten runs wiped in (a, d: scriptWipe) */
export function rowsAt(lines: Line[], t: number, S: number, wipe?: { a: number; d: number }, flash = FLASH): RowAt[] {
  const out: RowAt[] = [];
  for (const l of lines) {
    const r = rowIn(t, S + l.delay, RISE, flash); if (!r) continue;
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

/* ---------- end: envelope + paper plane over the sunburst ---------- */
type Pt = [number, number];
/** sunburst left: rays centred on the panel (x 905 in the picture) — .sunburst */
export const sunburstX = (g: number) => Math.round(panelCx(g) - 905);
/** plane box (590 wide, .plane), envelope box (542 wide × its scale) and the plane's front wing as a clip path, at t */
export function flightAt(t: number, g: number, en: { w: number; h: number } | null, pn: { w: number; h: number } | null) {
  const p = planeAt(t), e = envelopeAt(t, panelCx(g));
  const ph = pn ? 590 * pn.h / pn.w : 0, plane = pn ? { x: p.x, y: p.y, w: 590, h: ph } : null;
  let env: { x: number; y: number; w: number; h: number } | null = null, wing = '';
  if (en && e.s > 0) {
    const w = 542 * e.s, h = 542 * en.h / en.w * e.s;
    env = { x: e.x - w / 2, y: e.y - h / 2, w, h };
    // the envelope sits inside the plane: its front wing goes over it
    if (plane) wing = polyD(PLANE_WING.map(([x, y]) => [p.x + x, p.y + y] as Pt));
  }
  return { plane, env, wing };
}

/* ---------- howto-end ---------- */
export const SRC = 17.64;   // t = 0 in howto.mp4

const HEAD1 = { delays: [.16, .32, .44], wipe: { a: .58, d: .65 } }, HEAD2 = { delays: [0, .16, .28], wipe: { a: .527, d: .8 } };

/** panel content at t: the paper-plane flight, the wide picture, then the illustration */
function partAt(t: number): 'flight' | 'team' | 'ill' {
  if (t < END.team) return 'flight';
  return t < END.listen ? 'team' : 'ill';
}
/** headline block at t: none before the first slide, then headline 1, then headline 2 */
function headAt(t: number, v: Values) {
  if (t < END.listen) return null;
  if (t < END.gift) return { lines: headBlock(HEAD, v.headline1, v.sub1, HEAD1.delays), S: END.listen, wipe: HEAD1.wipe };
  return { lines: headBlock(HEAD, v.headline2, v.sub2, HEAD2.delays), S: END.gift, wipe: HEAD2.wipe };
}

/** what is on screen at t (both versions): panel grow fraction, panel content, headline block */
export function endAt(t: number, v: Values) {
  const g = t < END.listen ? panelMove(t, END.grow) : 1 - panelMove(t, END.listen + .02);
  const part = partAt(t);
  const head = headAt(t, v);
  return { g, part, ill: t < END.gift ? 'visual1' : 'visual2', head };
}

/* ---------- colour set ---------- */
/** the look in the clip's colour set: the source is green = the Lá set (its own colours and pictures, the pink bands
    too); other sets take the palette's roles and recolour the pictures (recolor.ts: bg.webp #F2F9DB → #D5EBB8 waves →
    bg → wave; the sunburst's rays → strong) */
export function howtoLook(theme: string) {
  if (!theme || theme === 'la') return { panel: PANEL_FILL, chip: '#69B437', stripe: '#407818', script: SCRIPT, flash: FLASH, solid: BAND.solid, tex: BAND.tex, bg: ASSET.bg, logo: false, sunburst: ASSET.sunburst };
  const p = palette(theme), rgb = [1, 3, 5].map(i => parseInt(p.band.slice(i, i + 2), 16)).join(',');
  return {
    panel: p.wave, chip: p.chip, stripe: mix(p.chip, '#000000', .4), script: p.chip, flash: p.accent, solid: p.band, tex: `rgba(${rgb},.55)`,
    logo: true,
    bg: recolorUrl({ src: ASSET.bg, from: ['#F2F9DB', '#D5EBB8'], to: [p.bg, p.wave] }),
    sunburst: recolorUrl({ src: ASSET.sunburst, from: ['#F1FADE', '#93CA4C'], to: [p.bg, p.strong] }),
  };
}
export type HowtoLook = ReturnType<typeof howtoLook>;
/** the momo logo baked into bg.webp (and the sunburst's bottom-left, 851 px down in it) — the recolour washes it out, so a
    recoloured background gets /momo/logo.png drawn back over it */
export const LOGO = { url: '/momo/logo.png', x: 55, y: 906, w: 128, h: 119, sunY: 851 };
/** pictures in the colour set, for the scene loaders (`derived`) */
export const howtoPictures = (theme: string) => { const l = howtoLook(theme); return { logo: LOGO.url, bg: l.bg, sunburst: l.sunburst }; };
