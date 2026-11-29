/* howto-cover: the clip's opening (howto.mp4 0 – 7.12 s): what is on screen when (coverAt, both versions); the
   Render version's op list is in canvas.ts. Below: the clip's layout, its motion and the geometry both versions draw.
   0 s question: rows at 0 / .08 / .16 / .24 s (rise + pink → black), the handwritten row wiped in (62.7 % at once, the
   rest over 0.8 s); illustration: first picture until 2.0 s (the bulb lights), then the question picture.
   3.60 s cut: chip opens from its centre (no rise), rows at +.16 / +.24 s; the illustration changes with the cut. */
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
};

/* ---------- colours (sampled) ---------- */
export const INK = '#000000';
export const FLASH = '#FF4A9A';           // every new text line starts pink and turns black (extrapolated to the start)
export const SCRIPT = '#6AB43A';          // handwritten words (CSS .script)
export const CHIP = { base: '#69B437', stripe: '#407818', period: 37, dark: 13.5, phase: -2, radius: 6 };   // 45° "/" stripes (CSS .chip, .stripes)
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

/* chip + description: chip (Display, white on green stripes) then description rows (Sans bold) */
export type ChipSpec = {
  x: number; top: number; h: number; size: number; pad: number; textBase: number;    // textBase: baseline below the chip top
  rowX: number; desc: number; descWeight: number; base0: number; pitch: number; maxW: number;
};
// cover "Gửi góp ý ngay": chip 52.6–793 × 54.3–172.6, G baseline 144.5; rows baselines 249.5 / 334.5
export const CHIP_COVER: ChipSpec = { x: 52.6, top: 54.3, h: 118.3, size: 95.5, pad: 18.3, textBase: 90.5, rowX: 54.6, desc: 69.8, descWeight: 700, base0: 249.5, pitch: 85, maxW: 836 };

export type ChipBlock = { chip: { x: number; top: number; w: number; h: number; text: string; font: string; tx: number; base: number } | null; rows: Line[] };
export function chipBlock(S: ChipSpec, chip: string, desc: string, rowDelays: number[]): ChipBlock {
  const c = chip.trim(), font = fontOf('D', S.size), tw = c ? measure(c, font).w : 0;
  const dl = lines(desc), dfont0 = fontOf('S', S.desc, S.descWeight);
  const k = Math.min(1, S.maxW / Math.max(1, ...dl.map(l => measure(l, dfont0).w)));
  const dsize = S.desc * k, dfont = fontOf('S', dsize, S.descWeight);
  return {
    chip: c ? { x: S.x, top: S.top, w: tw + S.pad * 2, h: S.h, text: c, font, tx: S.x + S.pad, base: S.top + S.textBase } : null,
    rows: dl.map((t, i) => ({ runs: [{ text: t, font: dfont, fam: 'S' as Fam, size: dsize, x: S.rowX, w: measure(t, dfont).w, script: false, color: INK }],
      base: S.base0 + i * S.pitch * k, delay: rowDelays[Math.min(i, rowDelays.length - 1)] })),
  };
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
/** chip: width fraction opened from the centre */
export const chipOpen = (t: number, T: number) => (t < T - 1e-6 ? 0 : inAt(t, T));

/** handwritten words: wiped in left → right; the first `a` of the width shows at once, the rest over d (cubic out) —
    Q "đề xuất hay" a .627 d .8 · "lắng nghe" .58 .65 · "Ý tưởng hay" .527 .8 */
export const scriptWipe = (t: number, T: number, a: number, d: number) => (t < T - 1e-6 ? 0 : a + (1 - a) * EASE.out.fn(ph(t, T, d)));

/** bands: a new pattern every 0.19 s, 9 changes then a hold (1.9 s cycle) — the clip changes at 0.36 + 1.9 n + 0.19 k */
export function bandCells(tSrc: number) {
  const u = tSrc - .36 + 1.9 * 4, c = Math.floor(u / 1.9), k = c * 9 + Math.min(8, Math.floor((u - c * 1.9) / .19));
  return [bandPattern(k, 0), bandPattern(k, 1), bandPattern(k + 3, 1)];
}

/* ---------- path data, picture sizes ---------- */
export const rr = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const f = (v: number) => +v.toFixed(2);
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}`
    + `H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;
};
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

/** "/" stripes over a box (CSS: repeating-linear-gradient(135deg …) from the box's top-left corner) */
function stripesD(x: number, y: number, w: number, h: number) {
  const P = CHIP.period, a = ((CHIP.phase % P) + P) % P;
  let d = '';
  for (let sx = x + a - Math.ceil(h / P + 1) * P; sx < x + w + h; sx += P)
    d += polyD([[sx, y], [sx + CHIP.dark, y], [sx + CHIP.dark - h, y + h], [sx - h, y + h]]);
  return d;
}
/** chip opening from its centre at S (rising with the rows when `rise`); its text follows the opening's left edge at 71 %
    (measured: text offset / edge offset .68 – .73 over 3.64 – 3.88 s), cut on the right. Box, text x and baseline at t,
    the opening (open), the rounded shape (shape) and the stripes as path data; null while closed. */
export function chipAt(b: ChipBlock, t: number, S: number, rise: boolean) {
  const c = b.chip, o = c ? chipOpen(t, S) : 0;
  if (!c || o <= 0) return null;
  const dy = rise ? rowIn(t, S)?.dy ?? 0 : 0, cx = c.x + c.w / 2, half = c.w * o / 2, top = c.top + dy;
  return {
    x: c.x, top, w: c.w, h: c.h, text: c.text, font: c.font, tx: c.tx + .71 * (cx - half - c.x), base: c.base + dy,
    open: rectD(cx - half, top - 4, half * 2, c.h + 8), shape: rr(c.x, top, c.w, c.h, CHIP.radius), stripes: stripesD(c.x, top, c.w, c.h),
  };
}

/* ---------- howto-cover ---------- */
export const Q_END = 3.6, DUR = 6.1, BULB = 2;   // DUR: the source's 7.12 s, cut — still from ~4.1 s, 2 s kept
export const hasChip = (v: Values) => !!(v.chip.trim() || v.desc.trim());
export const durationOf = (v: Values) => (hasChip(v) ? DUR : Q_END);

export const Q_ROWS = [0, .08, .16, .24], Q_WIPE = { a: .627, d: .8 }, CHIP_ROWS = [.16, .24];

/** illustration key: the chip slide's picture, else the first picture until the bulb lights, then the question picture */
function illAt(t: number, v: Values, slideB: boolean): string {
  if (slideB) return 'visual2';
  return v.visual0 && t < BULB ? 'visual0' : 'visual';
}

/** what is on screen at t (both versions): the illustration, the question rows or the chip block */
export function coverAt(t: number, v: Values) {
  const slideB = hasChip(v) && t >= Q_END;
  return {
    ill: illAt(t, v, slideB),
    question: slideB ? null : headBlock(HEAD, v.headline, '', Q_ROWS),
    chip: slideB ? chipBlock(CHIP_COVER, v.chip, v.desc, CHIP_ROWS) : null,
  };
}

/* ---------- colour set ---------- */
/** the look in the clip's colour set: the source is green = the Lá set (its own colours and pictures, the pink bands
    too); other sets take the palette's roles and recolour the pictures (recolor.ts: bg.webp #F2F9DB → #D5EBB8 waves →
    bg → wave; the sunburst's rays → strong) */
export function howtoLook(theme: string) {
  if (!theme || theme === 'la') return { panel: PANEL_FILL, chip: CHIP.base, stripe: CHIP.stripe, script: SCRIPT, flash: FLASH, solid: BAND.solid, tex: BAND.tex, bg: ASSET.bg, logo: false };
  const p = palette(theme), rgb = [1, 3, 5].map(i => parseInt(p.band.slice(i, i + 2), 16)).join(',');
  return {
    panel: p.wave, chip: p.chip, stripe: mix(p.chip, '#000000', .4), script: p.chip, flash: p.accent, solid: p.band, tex: `rgba(${rgb},.55)`,
    logo: true,
    bg: recolorUrl({ src: ASSET.bg, from: ['#F2F9DB', '#D5EBB8'], to: [p.bg, p.wave] }),
  };
}
export type HowtoLook = ReturnType<typeof howtoLook>;
/** the momo logo baked into bg.webp (and the sunburst's bottom-left, 851 px down in it) — the recolour washes it out, so a
    recoloured background gets /momo/logo.png drawn back over it */
export const LOGO = { url: '/momo/logo.png', x: 55, y: 906, w: 128, h: 119, sunY: 851 };
/** pictures in the colour set, for the scene loaders (`derived`) */
export const howtoPictures = (theme: string) => { const l = howtoLook(theme); return { logo: LOGO.url, bg: l.bg }; };
