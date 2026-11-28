/* Multi-slide perf ad (techday ad 48 by default): what Scene.tsx and canvas.ts share — text measuring, the slide list +
   timeline, the `card` slide (intro card / QR end card), the `step` slide (the step text of ad 48 over the _perf layout
   of the techday 6 s ads, vuong frame: background, card + KV, badge, bands). Pure functions of the values and the slide
   time. */
import type { CSSProperties } from 'react';
import { EASE, cubicBezier, lerp, mix, ph } from '../_kit/anim';
import { FD, FS } from '../_kit/canvas';
import { roundPoly } from '../_banner/layout';

/* ---------- text: weighted fonts (Momo Trust Sans 200–800 / Display / system Arial), measured with one canvas context
   so the Design (DOM) and Render (canvas) versions place every run at the same x ---------- */

/** S = Momo Trust Sans, D = Momo Trust Display, A = Arial Bold look (Liberation Sans on Linux, metric-compatible) */
export type Fam = 'S' | 'D' | 'A';
const FA = "Arial,'Liberation Sans',Helvetica,sans-serif";
export function famCss(f: Fam) {
  if (f === 'D') return FD;
  return f === 'A' ? FA : FS;
}
export const fontStr = (f: Fam, size: number, weight = 400) => `${weight} ${size}px ${famCss(f)}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measureW(text: string, f: Fam, size: number, weight = 400) {
  mctx!.font = fontStr(f, size, weight); return mctx!.measureText(text).width;
}
/** CSS line box of the font (half-leading model): ascent above the baseline, height */
export function lineBoxOf(f: Fam, size: number, weight = 400) {
  mctx!.font = fontStr(f, size, weight); const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/** a run of text placed by its baseline (DOM): same metrics as ctx.fillText(text, x, base) */
export type Run = { x: number; base: number; text: string; f: Fam; size: number; weight: number; color: string };
/** the measured part of a run's style, for an element with the `.run` class of scene.module.css (absolute,
    white-space pre): left, top = baseline − ascent, height, font (its shorthand leaves line-height normal) */
export function runAt(r: Omit<Run, 'text' | 'color'>): CSSProperties {
  const lb = lineBoxOf(r.f, r.size, r.weight);
  return { left: r.x, top: r.base - lb.asc, height: lb.h, font: fontStr(r.f, r.size, r.weight) };
}

/* ---------- slides: list syntax + timeline ----------
   One slide per line, fields separated by "|":
     type | headline rows (split by " / ") | sub (qr: the CTA text) | KV # (step) | seconds | text size | text x | KV lead
   (empty size / x = the scene's global values; KV lead = s before the slide that its KV already replaces the previous
   step's — ad 48 cuts the screen 2 frames before the text at 11.125 / 11.208)
   types: card (intro card, text inside, ad 48 0 – 3.875 s), step (_perf layout: rows top-left, card + KV below —
   KV # indexes the `kvs` pictures), qr (QR end card). "…" in a row = chip.
   Transitions (read on ad 48): card → step: cut, the step's card + KV rise 338 px (enterDy), rows start at
   once; step → step: text swap (old rows gone, new rows reveal from slide t 0) + KV cut, the card stays put (its top
   is fixed at 476 on every step of ads 48 and 05); → qr: cut, the QR card rises. */

export type SlideType = 'card' | 'step' | 'qr';
/** size / x: step text size and left edge (NaN = the scene's global value) */
export type Slide = { type: SlideType; head: string; sub: string; img: number; dur: number; t0: number; size: number; x: number; lead: number };
const DUR: Record<SlideType, number> = { card: 3, step: 3, qr: 2.875 };

export function parseSlides(src: string): Slide[] {
  const out: Slide[] = [];
  let t0 = 0;
  for (const line of src.split('\n')) {
    if (!line.trim()) continue;
    const f = line.split('|').map(s => s.trim());
    const type = (['card', 'step', 'qr'].includes(f[0]) ? f[0] : 'step') as SlideType;
    const rows = (s: string | undefined) => (s ?? '').split(' / ').map(r => r.trim()).filter(Boolean).join('\n');
    const d = parseFloat(f[4] ?? ''), img = parseInt(f[3] ?? '', 10);
    const dur = isFinite(d) && d > 0 ? d : DUR[type];
    out.push({ type, head: rows(f[1]), sub: type === 'qr' ? (f[2] ?? '') : rows(f[2]), img: isFinite(img) ? img : 0, dur, t0,
      size: parseFloat(f[5] ?? ''), x: parseFloat(f[6] ?? ''), lead: Math.max(0, parseFloat(f[7] ?? '') || 0) });
    t0 += dur;
  }
  return out;
}
export const totalDur = (s: Slide[]) => s.reduce((a, x) => a + x.dur, 0) || 1;
/** the slide on screen at t, its local time, the one before it */
export function slideAt(slides: Slide[], t: number) {
  let i = slides.findIndex(s => t < s.t0 + s.dur);
  if (i < 0) i = slides.length - 1;
  const s = slides[i];
  const lt = t - (s?.t0 ?? 0), next = slides[i + 1];
  /** KV shown: the next step's when its lead has started */
  const kv = s?.type === 'step' && next?.type === 'step' && next.lead > 0 && lt >= s.dur - next.lead ? next.img : s?.img ?? 0;
  return { s, i, lt, prev: i > 0 ? slides[i - 1] : null, kv };
}
/** KV pictures are cut from the source at this box (frame coords, vuong); the phone's top pokes out above the card */
export const KV_VUONG = { box: { x: 46, y: 300, w: 1105, h: 850 }, phone: { x: 363, y: 440, w: 465, h: 140, r: 56 } };

/* _perf values of a step slide (no logo row: the MoMo logo is the image badge in the card's bottom-left notch). */
type G = { theme: string; bg: string; wave: string; headSize: string; subSize: string; textX: string };
export const stepValues = (s: Slide, v: G) => ({
  headline: s.head, sub: s.sub, cta: '', badge: '', theme: v.theme, bg: v.bg, wave: v.wave, ctaColor: '#F1409C', style: 'waves',
  textX: String(isFinite(s.x) ? s.x : parseFloat(v.textX) || 100), headSize: v.headSize, subSize: v.subSize, subWeight: '400', cardBox: '', logoY: '',
});
export const stepSize = (s: Slide, v: G) => isFinite(s.size) && s.size > 0 ? s.size : parseFloat(v.headSize) || 70;

/* ---------- `card` slide ----------
   The full notched card with the text inside it (intro card, QR end card).
   Measured on techday ad 48 (1200×1200, 24 fps): QR end card 14.333 – 17.2 s (and the same card at 0 – 3.88 s).
     card   top edge 765 536 382 285 217 167 129 101 80 65 55 50 48 (one frame each from the cut):
            top = lerp(1150, 48, bezier(.2,.4,.1,1)((t + .07) / .58)), rms 1.2 px. The text, QR and CTA do NOT ride
            with it: they sit in their final place, clipped by the card as its edge passes. Bands, logo, bg stay.
     rows   chip box opens from its centre (linear −.03 – .33 s: widths .42 .60 .70 .80 .93 at .125 … .292),
            its white word clipped with it; plain rows appear pink #EB3A91 at .16 s → ink (.2 – .375 s)
     QR     white rounded square appears at .208 s at ×.66 → 1 about its centre (.42 s, bezier 0 .6 .6 1):
            ×.66 .80 .85 .89 .92 .945 at .208 … .417 (fit rms < .01)
     CTA    appears flat at .367 s, lifts to 13.5 px (.3 s, bezier .4 0 .1 1), settles to 9 px (+.53 s, .34 s ease-out)
            (the _perf CTA motion; face + white inner line + striped 3D side)
     bands  cells re-drawn every .1867 s (as _perf)
   The Design version's copies of these numbers (CARD.box, BG, BANDS, LOGO, CHIP colours, QR, CTA) are in
   scene.module.css (card slide) — change both. */

export type Pt = [number, number];
export const CW = 1200, CH = 1200;

/** card polygon at rest (clockwise from the top-left notch), radius 12 — ad 48 */
export const CARD = {
  pts: [[96, 47], [1152, 47], [1152, 1151], [183, 1151], [183, 1022], [47, 1022], [47, 99], [96, 99]] as Pt[],
  r: 12, top: 47, box: { x: 47, y: 47, w: 1105, h: 1104 },
};
export const BG = { color: '#FDEFEF', stripe: '#FBE3E4' };
/** background stripes (only seen around the card): centre y0 + 42.1·k + 13·sin(2π(x − 600)/480), 24 px thick (_perf numbers) */
export function stripesD() {
  let d = '';
  for (let k = 0; k < 30; k++) {
    const yc = (x: number) => 35 + 42.1 * k + 13 * Math.sin(2 * Math.PI * (x - 600) / 480);
    let s = '';
    for (let x = 0; x <= CW; x += 24) s += `${s ? 'L' : 'M'}${x} ${(yc(x) - 12).toFixed(1)} `;
    for (let x = CW; x >= 0; x -= 24) s += `L${x} ${(yc(x) + 12).toFixed(1)} `;
    d += s + 'Z ';
  }
  return d;
}
/** "momo" barcode bands on the right edge, over the card (fixed to the frame) */
export const BANDS = { x: 1090, w: 62, groups: [48, 473, 906], rows: 8, gh: 245, solid: '#F58CBC', tick: .18667 };
function hash(n: number) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }
export function cardBandCells(t: number) {
  const cw = BANDS.w / 2, ch = BANDS.gh / BANDS.rows, tick = Math.floor(Math.max(0, t) / BANDS.tick), out: { x: number; y: number; w: number; h: number; solid: boolean }[] = [];
  BANDS.groups.forEach((gy, g) => { for (let i = 0; i < BANDS.rows * 2; i++)
    out.push({ x: BANDS.x + (i & 1) * cw, y: gy + (i >> 1) * ch, w: cw, h: ch + .5, solid: hash(tick * 7919 + g * 131 + i * 17 + 3) < .36 }); });
  return out;
}
export const LOGO = { x: 49, y: 1055, w: 104, h: 97 };      // momo logo in the bottom-left tab

/* ---------- card entrance ---------- */
const cardRiseE = cubicBezier(.2, .4, .1, 1);
export const cardTop = (t: number) => lerp(1150, CARD.top, cardRiseE(ph(t + .07, 0, .58)));
/** card outline with its top edge (and the notch under it) moved to `top` */
export const cardPath = (top: number) => roundPoly(CARD.pts.map(([x, y]) => [x, y < CARD.top + 100 ? y + top - CARD.top : y] as Pt), CARD.r);

/* ---------- text rows: "…" = chip, plain words otherwise ---------- */
/** where the rows go: QR end card = centred (Display 70, row widths 487 / 614 measured, chip 94 px tall from 73.5 px
    above the baseline); intro card of ad 48 = left at x 161, rows 544.5 / 636, sub (Sans) at 708 from 1.33 s */
export type CardText = { align: 'center' | 'left'; x: number; base: number[]; sub?: { base: number; size: number; w: number; t0: number };
  /** intro card: rows from .0 / .04 …, pink until +.17 then → ink in .2 s (black from .25 s on ad 48) */
  early?: boolean };
export const QR_TEXT: CardText = { align: 'center', x: 599, base: [278.5, 372, 466] };
export const INTRO_TEXT: CardText = { align: 'left', x: 161, base: [544.5, 636, 728], sub: { base: 708, size: 46, w: 500, t0: 1.33 }, early: true };
export const TEXT = { f: 'D' as Fam, size: 70, w: 400, chip: { up: 1.05, h: 1.343, pad: .2 } };
export const CHIP = { base: '#D2163D', stripe: '#9E000E', st: (h: number) => ({ period: h * .311, dark: h * .117, phase: h * .1, radius: h * .055 }) };
export const FLASH = '#EB3A91';
export type Seg = { x: number; text: string; chip: boolean; w: number };
export type Row = { i: number; base: number; segs: Seg[]; size: number; f: Fam; w: number; t0: number; flash?: number };
type RowAt = { i: number; base: number; f: Fam; size: number; wt: number; t0: number };
function rowOf(line: string, { i, base, f, size, wt, t0 }: RowAt, ct: CardText): Row {
  const sp = measureW(' ', f, size, wt), pad = TEXT.chip.pad * size;
  const parts = line.split(/["“”]/).map((p, k) => ({ text: p.trim(), chip: k % 2 === 1 })).filter(p => p.text);
  const segs: Seg[] = parts.map(p => ({ x: 0, text: p.text, chip: p.chip, w: measureW(p.text, f, size, wt) + (p.chip ? pad * 2 : 0) }));
  const total = segs.reduce((a, s, k) => a + s.w + (k ? sp : 0), 0);
  let x = ct.align === 'center' ? ct.x - total / 2 : ct.x;
  for (const s of segs) { s.x = x; x += s.w + sp; }
  return { i, base, segs, size, f, w: wt, t0 };
}
export function cardRows(headline: string, ct: CardText = QR_TEXT, sub = ''): Row[] {
  const rows = headline.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 3)
    .map((line, i) => rowOf(line, { i, base: ct.base[i], f: TEXT.f, size: TEXT.size, wt: TEXT.w, t0: ct.early ? .04 * i : rowT0(i) }, ct));
  if (ct.early) rows.forEach(r => { r.flash = .17; });
  if (ct.sub && sub.trim()) rows.push(rowOf(sub.trim(), { i: rows.length, base: ct.sub.base, f: 'S', size: ct.sub.size, wt: ct.sub.w, t0: ct.sub.t0 }, ct));
  return rows;
}
/** row i shows from rowT0(i): the first row is there from the cut (clipped by the card), the next from .16 s */
export const rowT0 = (i: number) => i ? .12 + .04 * i : 0;
/** chip box (and its word) opened from the centre: 0..1 of its width */
export const chipReveal = (t: number, r: Row) => ph(t, r.t0 - .03, .36);
/** plain words: pink flash, then → ink (.2 – .375 s for row 1); null = not shown yet */
export function rowColor(t: number, r: Row, ink: string) {
  if (t < r.t0) return null;
  const d = r.flash ? .2 : .175;
  return mix(FLASH, ink, ph(t, (r.flash ?? .04) + r.t0, d));
}

/* ---------- QR + CTA ---------- */
export const QR = { x: 410, y: 422, s: 380, r: 30, inner: { x: 435, y: 447, s: 330 } };
const qrE = cubicBezier(0, .6, .6, 1);
export const qrScale = (t: number) => t < .2 ? 0 : lerp(.66, 1, qrE(ph(t, .208, .42)));
export const CTA = { x: 425, y: 852, w: 337, h: 84, r: 6, size: 60, w8: 800, f: 'S' as Fam, base: 920, rest: 9, k: .93,
  face: '#F23F9A', side: '#E04EA0', sideStripe: '#FFFFFF' };
const ctaE = cubicBezier(.4, 0, .1, 1);
export const CTA_T0 = .367;
/** depth of the CTA's 3D side (face moved up-left by it), null before it appears */
export function ctaDepth(t: number) {
  if (t < CTA_T0) return null;
  let d = 13.5 * ctaE(ph(t, CTA_T0, .3));
  if (t > CTA_T0 + .53) d = lerp(13.5, CTA.rest, EASE.out.fn(ph(t, CTA_T0 + .53, .34)));
  return d;
}
/** CTA geometry at depth d: the face sits `rest` up-left of its base at rest */
export function ctaGeom(d: number) {
  const bx = CTA.x + CTA.rest, by = CTA.y + CTA.rest * CTA.k;
  return { fx: bx - d, fy: by - d * CTA.k, dx: d, dy: d * CTA.k };
}
export const sideStripes = (h: number) => ({ period: h * .13, dark: h * .045, phase: 0 });
/** the values a card slide draws */
export type CardValues = { headline: string; sub?: string; qr: string; cta: string; ink: string; fill: string; logo: string };

/* ---------- `step` slide ----------
   The _perf layout (background, card, KV, badge, bands; below) with the step-slide text of ad 48 (techday
   1030171423036179, 1200², 24 fps; steps at 3.875 / 8.375 / 11.125 s), measured:
     card   fixed for every step (top 476, notch 50 × 52) whatever the text height — ad 05 the same (428 @1080 = 476)
     text   per-slide size (78 / 68.5 / 67.7 px Display: row widths + cap heights), first baseline 37.2 + 1.37·size
            (144 / 131 / 128 measured), pitch 1.39·size; chip box 1.044·size above the baseline, 1.34·size tall,
            text padding .12·size
     rows   row i starts at .085·i s (slide time; row 2 of step 2 is 19 px low at .292 s): rises .97·size (76 px at 78:
            offsets 76 46 33 23 16 11 8 5 at 0 … .292, fit bezier .1 1 .7 1 over .54 s, rms .3 px), unmasked; pink
            #EB3A91, → ink over .2 s from start + .17 s
     chip   the striped box pops in at 42 % of its width .02 s after its row starts and opens from its centre
            (quadratic ease-out, .34 s: .49 .60 .73 .79 .86 .93 .97 1 at .125 … .417 on steps 1 and 2); its white word
            rises with the row, inside the box
     enter  after a card slide the card's top edge (and the KV with it) rises 338 px → 0 (bezier 0 .2 .1 1, .54 s): card
            top 812 681 626 588 559 537 520 506 496 488 482 478 476; the bottom and the logo notch stay put */

export type StepGeom = {
  card: { x0: number; y0: number; x1: number; y1: number; notch: [number, number] };
  base0: [number, number];      // first baseline = a + b·size
  lh: number; chip: Spec['chip'];
};
export const STEP_GEOM: Partial<Record<PFmt, StepGeom>> = {
  vuong: {
    card: { x0: 46, y0: 476, x1: 1151, y1: 1150, notch: [50, 52] },
    base0: [37.2, 1.37], lh: 1.39, chip: { up: 1.044, upC: 0, h: 1.34, hC: 0, pad: .12, gap: .12 },
  },
};

/** the _perf layout with the step-slide geometry (what the _perf pieces draw) */
export function stepLayout(fmt: PFmt, v: LayoutValues, sz: Sizes, size: number, g: StepGeom) {
  const S0 = SPECS[fmt], style = styleOf(v.style);
  const S: Spec = {
    ...S0,
    text: { ...S0.text, base0None: g.base0[0] + g.base0[1] * size, lh: g.lh, chipGap: 0 },
    chip: g.chip,
    card: { ...S0.card, ...g.card, fixed: true, anchor: [(g.card.x0 + g.card.x1) / 2, S0.card.anchor[1]] },
    bands: { ...S0.bands, x: g.card.x1 - S0.bands.w },
  };
  const th = themeOf(v.theme, v.bg, v.wave, v.ctaColor, style);
  const logos = logoRects(S, sz.logo, sz.partner), badge = badgeLayout(S, v.badge, sz.badgeIcon);
  const tl = textLayout(S, { ...v, headSize: String(size) }, logos.bottom != null ? logos.bottom + S.text.base0 : S.text.base0None);
  const card = cardBox(S, tl), C = S.card;
  const vis: Rect = { x: card.x0, y: card.y0 - C.room, w: card.x1 - card.x0, h: card.y1 - card.y0 + C.room };
  return { fmt, S, style, th, logos, badge, tl, card, vis };
}
const cache = new Map<string, PerfLayout>();
const fontsKey = () => { let n = 0; document.fonts.forEach(f => { if (f.status === 'loaded') n++; }); return n; };
export function stepLayoutCached(fmt: PFmt, v: LayoutValues, sz: Sizes, size: number, g: StepGeom) {
  const k = JSON.stringify([fmt, v, sz, size, g.card, fontsKey()]);
  let L = cache.get(k);
  if (!L) {
    L = stepLayout(fmt, v, sz, size, g);
    if (cache.size > 64) cache.clear();
    cache.set(k, L);
  }
  return L;
}

/* ---------- motion ---------- */
const riseE = cubicBezier(.1, 1, .7, 1), enterE = cubicBezier(0, .2, .1, 1);
export const rowStart = (i: number) => .085 * i;
export const rowDy = (t: number, i: number, size: number) => .97 * size * (1 - riseE(ph(t, rowStart(i), .54)));
export const rowInk = (t: number, i: number, ink: string) => mix(FLASH, ink, ph(t, rowStart(i) + .17, .2));
export const chipOpen = (t: number, i: number) => t < rowStart(i) + .02 ? 0 : lerp(.42, 1, 1 - (1 - ph(t, rowStart(i) + .02, .34)) ** 2);
export const enterDy = (t: number) => lerp(338, 0, enterE(ph(t, 0, .54)));

export type StepRow = { i: number; base: number; size: number; dy: number; color: string;
  runs: { x: number; text: string; fam: 'D' | 'S'; w: number }[];
  chip: { x: number; top: number; w: number; h: number; text: string; textX: number; open: number } | null };
/** the rows at slide time t (rows not started yet are left out) */
export function stepRows(L: PerfLayout, t: number): StepRow[] {
  return L.tl.lines.filter(l => t >= rowStart(l.i)).map(l => ({
    i: l.i, base: l.base, size: l.size, dy: rowDy(t, l.i, l.size), color: rowInk(t, l.i, L.th.ink),
    runs: textRuns(l),
    chip: l.chip ? { ...l.chip, open: chipOpen(t, l.i) } : null,
  }));
}

/** the frame with the card's top edge `enter` px lower and the KV moved with it */
export function entered(L: PerfLayout, F: PerfFrame, enter: number): PerfFrame {
  if (!enter) return F;
  const pts = cardPts(L.S, L.card, L.card.y0 + enter, L.badge);
  return { ...F, pts, d: cardD(L.S, pts), kvDy: F.kvDy + enter };
}
/** KV picture box (frame coords) and the phone top that pokes out above the card */
export type KvGeom = { box: { x: number; y: number; w: number; h: number }; phone: { x: number; y: number; w: number; h: number; r: number } };

/* ---------- the _perf layout (MoMo performance ads, "techday" set, 6 s), vuong frame: ad 35 = 760346636836316,
   1200×1200. Numbers measured on the settled frames (t ≈ 5.9 s). Pieces: background (waves), headline (Display) +
   subline (Sans) with "…" chips and **bold** spans, KV card (notched; its top edge sits under the text), service badge
   in the card's bottom-left notch, "momo" bands on the card's right edge. ---------- */
export type PFmt = 'vuong';
export type Style = 'waves' | 'dark' | 'red' | 'tet';
export const styleOf = (s: string): Style => (['dark', 'red', 'tet'].includes(s.trim()) ? s.trim() : 'waves') as Style;

export type Spec = {
  W: number; H: number;
  /** MoMo logo (top-left, or bottom-left for n628); partner logo after it, same centre line, ≤ h tall */
  logo: { x: number; y: number; h: number; gap: number; maxW: number };
  /** text column: x (default; config textX overrides), right = the edge rows may not cross (a longer row shrinks its
      block; the sizes in the config are maxima); first baseline `base0` px below the logo row's bottom, or at `base0None`
      without a logo (it does not move with the text size: ads 35 / 22 at 46 / 70 px both sit 84 px under the logo,
      37 / 53 without logo both at 145); line pitch lh × size, + chipGap px after a row with a chip; margins between
      blocks (CSS-like line boxes) */
  text: { x: number; right: number; base0: number; base0None: number; lh: number; subLh: number; subGap: number; ctaGap: number; chipGap: number };
  /** "…" chip: box top up·size + upC above the baseline, h·size + hC tall, text padding pad·size, extra gap·size
      beside it (on top of a space) */
  chip: { up: number; upC: number; h: number; hC: number; pad: number; gap: number };
  /** CTA button: text size, face height, side (3D) depth at rest */
  cta: { size: number; h: number; pad: number; lift: number };
  /** card: box, which edge follows the text ('top': y0 = text bottom + gap; 'left': fixed x0), raised edge position,
      top-left notch (w, h), corner radius; visual: scale ×k about anchor when raised, room for the pop-out above */
  card: { x0: number; y0: number; x1: number; y1: number; edge: 'top' | 'left'; raised: number; notch: Pt; r: number;
    gapText: number; gapCta: number; anchor: Pt; k: number; room: number;
    /** top-right notch (w, h below the top edge) for the bands; bottom-left notch when there is no badge */
    tr?: Pt; bl?: Pt;
    /** the box does not follow the text (dark: a frame-sized card behind everything) */
    fixed?: boolean };
  /** service badge (white pill, theme border) at bottom-left; the card's bottom-left notch is cut around it */
  badge: { x: number; y: number; h: number; border: number; icon: { x: number; y: number; w: number; h: number }; textX: number; size: number; base: [number, number]; padR: number; notchR: number; notchT: number };
  bands: { x: number; w: number; groups: Pt[]; rows: number };
  /** background stripes: centre y = y0 + period·k + amp·sin(2π(x − x0)/len), thickness th; alpha ramp along x (a, b, pow) */
  waves: { y0: number; period: number; amp: number; len: number; x0: number; th: number; a: number; b: number; pow: number };
  /** timings read per frame (separate renders, see the _perf motion below): first row start, extra delay of the subline block, chip
      open / flash after a row starts, rise (px, s, bezier), chip lift after text0, card edge: starts raised?, way back;
      CTA: after the last row starts, presses after it appears (hold, depth) */
  motion: {
    text0: number; subDelay: number; open: number; flash: number; rise: { px: number; d: number; ease: readonly number[] }; lift: number;
    startRaised: boolean; back: { t0: number; d: number; ease: readonly number[] };
    /** card at rest from t = 0 (a slide after the first) */
    rest?: boolean;
    cta: { delay: number; press: number[]; hold: number; depth: number };
  };
};

const VUONG: Spec = {
  W: 1200, H: 1200,
  logo: { x: 47, y: 49, h: 103, gap: 40, maxW: 420 },                          // logo.png drawn 111×103
  text: { x: 87, right: 1060, base0: 84.3, base0None: 145, lh: 1.217, subLh: 1.217, subGap: 16, ctaGap: 22.4, chipGap: 0 },
  // "0đ" at 45.8 px: 561..642 × 246..306 (base 292.5); ad 37: 70.2 px → 85 tall
  chip: { up: .77, upC: 11, h: 1, hC: 14.5, pad: .2, gap: .12 },
  cta: { size: 38, h: 67, pad: 10.5, lift: 8 },                                  // face 87..411 × 378..444, side 8 × 7 px
  card: { x0: 46, y0: 513, x1: 1151, y1: 1150, edge: 'top', raised: 196, notch: [34, 45], r: 10,
    gapText: 46, gapCta: 61, anchor: [600, 1050], k: .284, room: 131 },
  badge: { x: 48, y: 1050, h: 99, border: 3, icon: { x: 59, y: 1058, w: 76, h: 84 }, textX: 149.5, size: 30.5, base: [1095.5, 1130.5], padR: 14, notchR: 23, notchT: 25 },
  bands: { x: 1090, w: 62, groups: [[48, 245], [473, 249], [906, 245]], rows: 8 },
  waves: { y0: 35, period: 42.1, amp: 13, len: 480, x0: 600, th: 24, a: 580, b: 1180, pow: 1.15 },
  motion: {                                                                     // ad 35 @25 fps
    text0: 1.07, subDelay: 0, open: .03, flash: .01, rise: { px: 54, d: .44, ease: [.2, .2, 0, 1] }, lift: 2.12,
    startRaised: false, back: { t0: .8, d: .6, ease: [.8, 0, .2, 1] },
    cta: { delay: .42, press: [2.12, 2.36], hold: .08, depth: 3 },
  },
};

export const SPECS: Record<PFmt, Spec> = { vuong: VUONG };

/* ---------- colours ---------- */
export const INK = '#000000', BAND_SOLID = '#F58CBC';   // BAND_SOLID: CSS twin .bandSolid (scene.module.css)
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
function hsl(c: string) {
  const [r, g, b] = hex(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)), h = hue6(r, g, b, mx, d);
  return [h * 60, s, l];
}
/** hue in sixths of the circle (0..6) of an RGB colour with max channel mx and chroma d > 0 */
function hue6(r: number, g: number, b: number, mx: number, d: number) {
  if (mx === r) return ((g - b) / d + 6) % 6;
  return mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
}
const hslCss = (h: number, s: number, l: number) => `hsl(${h.toFixed(1)} ${(Math.min(1, s) * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;
/** chip stripes: deeper, more saturated shade of the chip (#D51B40 → #9E000E measured on ad 35) */
const deeper = (c: string, k = .66) => { const [h, s, l] = hsl(c); return hslCss(h + 6, s * 1.3, l * k); };
export const themeOf = (chip: string, bg: string, wave: string, cta: string, style: Style) => ({
  chip, stripe: deeper(chip), bg, wave, cta, ctaSide: mix(cta, '#000000', .06), ctaSideStripe: mix(cta, '#ffffff', .38),
  ink: style === 'dark' ? '#ffffff' : INK, style,
});
export type Theme = ReturnType<typeof themeOf>;

/* ---------- fonts ---------- */
export const fontCss = (fam: 'D' | 'S', size: number, w = 400) => `${w} ${size}px ${fam === 'D' ? FD : FS}`;
export function measure(text: string, fam: 'D' | 'S', size: number, w = 400) { mctx!.font = fontCss(fam, size, w); return mctx!.measureText(text).width; }
/** line box with line-height lh (font ascent 1.03, descent .28 of the size): baseline → box top / bottom */
const boxUp = (lh: number) => 1.03 - (1.31 - lh) / 2, boxDown = (lh: number) => .28 - (1.31 - lh) / 2;

/* ---------- text rows ---------- */
export type Chip = { x: number; top: number; w: number; h: number; text: string; textX: number };
/** a row: text before the chip, the chip, the tail after it; w = font weight of the plain runs (chips: Display 400) */
export type Line = { i: number; base: number; size: number; fam: 'D' | 'S'; w: number; x: number; text: string; chip?: Chip; tail?: { x: number; text: string }; sub: boolean };

const isQuote = (c: string) => c === '"' || c === '“' || c === '”';
const EOL = /[\n\r\u2028\u2029]/;
/** a row cut at its first pair of quote marks: [whole, before, inside, after] — what
    /^(.*?)["“”]([^"“”]*)["“”](.*)$/ matches (before / after hold no line terminator), without its backtracking */
function quoted(l: string): [string, string, string, string] | null {
  const q: number[] = [];
  for (let k = 0; k < l.length; k++) if (isQuote(l[k])) q.push(k);
  for (let n = 0; n + 1 < q.length; n++) {
    const i = q[n], j = q[n + 1];
    if (EOL.test(l.slice(0, i))) return null;
    if (!EOL.test(l.slice(j + 1))) return [l, l.slice(0, i), l.slice(i + 1, j), l.slice(j + 1)];
  }
  return null;
}
const PUNCT = /^[:;,.!?…)*]/;
const rows = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);
const plain = (l: string) => l.replace(/["“”]/g, '');
/* **bold** spans inside a row: segments of a text with their weight (the row's weight outside the markers) */
export type BoldSeg = { text: string; w: number };
export const segsOf = (text: string, w: number): BoldSeg[] => text.split('**').map((t, i) => ({ text: t, w: i % 2 ? 700 : w })).filter(g => g.text);
const strip = (t: string) => t.replace(/\*\*/g, '');
const mw = (text: string, fam: 'D' | 'S', size: number, w: number) => segsOf(text, w).reduce((a, g) => a + measure(g.text, fam, size, g.w), 0);
/** space between a chip and the tail after it: a hair before punctuation, else a word gap */
const tailGap = (after: string, size: number, gap: number) => PUNCT.test(strip(after)) ? size * .04 : gap;
function rowWidth(CHIP: Spec['chip'], l: string, fam: 'D' | 'S', size: number, wt: number) {
  const m = quoted(l);
  if (!m || !m[2].trim()) return mw(plain(l), fam, size, wt);
  const before = m[1].trim(), after = plain(m[3]).trim(), gap = measure(' ', fam, size, wt) + size * CHIP.gap;
  return (before ? mw(before, fam, size, wt) + gap : 0) + measure(strip(m[2].trim()), 'D', size) + size * CHIP.pad * 2 + (after ? tailGap(after, size, gap) + mw(after, fam, size, wt) : 0);
}
const fit = (C: Spec['chip'], ls: string[], fam: 'D' | 'S', wt: number, max: number, width: number) =>
  Math.min(max, ...ls.map(l => { const w = rowWidth(C, l, fam, 100, wt); return w > 0 ? width * 100 / w : max; }));
type LineAt = { i: number; x: number; base: number; size: number; fam: 'D' | 'S'; wt: number; sub: boolean };
function lineOf(CHIP: Spec['chip'], l: string, { i, x, base, size, fam, wt, sub }: LineAt): Line {
  const m = quoted(l);
  if (!m || !m[2].trim()) return { i, base, size, fam, w: wt, x, text: plain(l), sub };
  const before = m[1].trim(), after = plain(m[3]).trim(), gap = measure(' ', fam, size, wt) + size * CHIP.gap, text = strip(m[2].trim());
  const cx = before ? x + mw(before, fam, size, wt) + gap : x, w = measure(text, 'D', size) + size * CHIP.pad * 2;
  return {
    i, base, size, fam, w: wt, x, text: before, sub,
    chip: { x: cx, top: base - size * CHIP.up - CHIP.upC, w, h: size * CHIP.h + CHIP.hC, text, textX: cx + size * CHIP.pad },
    ...(after ? { tail: { x: cx + w + tailGap(after, size, gap), text: after } } : {}),
  };
}
/** the plain runs of a row (text before the chip, tail) cut at the **bold** markers, each at its own x, with its weight */
export function textRuns(l: Line) {
  const out: { x: number; text: string; fam: 'D' | 'S'; w: number }[] = [];
  const add = (x0: number, t: string) => { let x = x0; for (const g of segsOf(t, l.w)) { out.push({ x, text: g.text, fam: l.fam, w: g.w }); x += measure(g.text, l.fam, l.size, g.w); } };
  if (l.text) add(l.x, l.text);
  if (l.tail) add(l.tail.x, l.tail.text);
  return out;
}
export const num = (s: string, d: number) => { const n = parseFloat(s); return isFinite(n) && n > 0 ? n : d; };

export type TextIn = { headline: string; sub: string; cta: string; textX: string; headSize: string; subSize: string; subWeight: string };
export type CtaBox = { x: number; y: number; w: number; h: number; size: number; text: string; textX: number; base: number };
export type TextLayout = { lines: Line[]; cta: CtaBox | null; bottom: number; hs: number; ss: number };

/** baseline → top of the first line box: the headline's (head = its row count, size hs), else the subline's, else the CTA size */
function firstUp(S: Spec, head: number, hs: number, sub: number, ss: number) {
  if (head) return boxUp(S.text.lh) * hs;
  return sub ? boxUp(S.text.subLh) * ss : S.cta.size;
}
/** headline + subline rows (i = reveal order) and the CTA under them, stacked from `top` (first line box top) */
export function textLayout(S: Spec, v: TextIn, base0: number): TextLayout {
  const T = S.text, x = num(v.textX, T.x), H = rows(v.headline), Sb = rows(v.sub);
  const sw = Math.round(num(v.subWeight, 400));
  const width = T.right - x;
  const hs = H.length ? fit(S.chip, H, 'D', 400, num(v.headSize, 70), width) : 0, ss = Sb.length ? fit(S.chip, Sb, 'S', sw, num(v.subSize, 30.5), width) : 0;
  const top = base0 - firstUp(S, H.length, hs, Sb.length, ss);                                   // first line box top
  const lines: Line[] = [];
  let y = top, bottom = top;                                       // y: top of the next line box
  let extra = 0;                                                    // chipGap after each chip row
  H.forEach((l, j) => {
    const b = y + boxUp(T.lh) * hs + j * T.lh * hs + extra, ln = lineOf(S.chip, l, { i: lines.length, x, base: b, size: hs, fam: 'D', wt: 400, sub: false });
    lines.push(ln); bottom = b + boxDown(T.lh) * hs; if (ln.chip) extra += T.chipGap;
  });
  if (H.length) y = bottom + T.subGap;
  Sb.forEach((l, j) => { const b = y + boxUp(T.subLh) * ss + j * T.subLh * ss; lines.push(lineOf(S.chip, l, { i: lines.length, x, base: b, size: ss, fam: 'S', wt: sw, sub: true })); bottom = b + boxDown(T.subLh) * ss; });
  let cta: CtaBox | null = null;
  const ct = v.cta.trim();
  if (ct) {
    const C = S.cta, y0 = lines.length ? bottom + T.ctaGap : top, w = measure(ct, 'D', C.size) + C.pad * 2;
    cta = { x, y: y0, w, h: C.h, size: C.size, text: ct, textX: x + C.pad, base: y0 + C.h / 2 + C.size * .41 };
    bottom = y0 + C.h + C.lift;
  }
  return { lines, cta, bottom, hs, ss };
}

/* ---------- logo row ---------- */
export type Rect = { x: number; y: number; w: number; h: number };
const sized = (sz: { w: number; h: number }, h: number, maxW: number) => { let w = sz.w * h / sz.h; if (w > maxW) { h *= maxW / w; w = maxW; } return { w, h }; };
/** MoMo logo then the partner logo, on the logo's centre line; null when the image is missing */
export function logoRects(S: Spec, logo: { w: number; h: number } | null, partner: { w: number; h: number } | null) {
  const L = S.logo, a = logo ? sized(logo, L.h, L.maxW) : null;
  const lr: Rect | null = a ? { x: L.x, y: L.y + (L.h - a.h) / 2, ...a } : null;
  const px = lr ? lr.x + lr.w + L.gap : L.x, b = partner ? sized(partner, L.h, L.maxW) : null;
  const pr: Rect | null = b ? { x: px, y: L.y + (L.h - b.h) / 2, ...b } : null;
  return { logo: lr, partner: pr, bottom: lr || pr ? L.y + L.h : null };
}

/* ---------- badge ---------- */
export type Badge = { box: Rect; icon: Rect | null; lines: { text: string; x: number; base: number }[]; size: number; image: boolean };
/** text + icon → white pill drawn here; icon only → the picture is the badge (fixed height); nothing → no badge */
export function badgeLayout(S: Spec, text: string, icon: { w: number; h: number } | null): Badge | null {
  const B = S.badge, ls = rows(text).slice(0, 2);
  if (!ls.length) {
    if (!icon) return null;
    const w = icon.w * B.h / icon.h;
    return { box: { x: B.x, y: B.y, w, h: B.h }, icon: { x: B.x, y: B.y, w, h: B.h }, lines: [], size: B.size, image: true };
  }
  const tw = Math.max(...ls.map(l => measure(l, 'S', B.size, 500)));
  let ic: Rect | null = null;
  if (icon) { const I = B.icon, k = Math.min(I.w / icon.w, I.h / icon.h), w = icon.w * k, h = icon.h * k; ic = { x: I.x + (I.w - w) / 2, y: I.y + (I.h - h) / 2, w, h }; }
  const tx = icon ? B.textX : B.x + (B.textX - B.icon.x);
  const one = ls.length === 1 ? [(B.base[0] + B.base[1]) / 2] : B.base;
  return { box: { x: B.x, y: B.y, w: tx + tw + B.padR - B.x, h: B.h }, icon: ic, lines: ls.map((l, j) => ({ text: l, x: tx, base: one[j] })), size: B.size, image: false };
}

/* ---------- card ---------- */
/** final card box: its free edge after the text (vuong / doc) or fixed (ngang) */
export function cardBox(S: Spec, tl: TextLayout) {
  const C = S.card;
  if (C.edge === 'left' || C.fixed) return { x0: C.x0, y0: C.y0, x1: C.x1, y1: C.y1 };
  const gap = tl.cta ? C.gapCta : C.gapText, y0 = tl.lines.length || tl.cta ? Math.round(tl.bottom + gap) : C.y0;
  return { x0: C.x0, y0, x1: C.x1, y1: C.y1 };
}
/** outline: top-left notch, bottom-left notch around the badge (if any); `edge` = current top (or left) */
export function cardPts(S: Spec, b: { x0: number; y0: number; x1: number; y1: number }, edge: number, badge: Badge | null): Pt[] {
  const C = S.card, [nw, nh] = C.notch, B = S.badge;
  const x0 = C.edge === 'left' ? edge : b.x0, y0 = C.edge === 'top' ? edge : b.y0;
  const P: Pt[] = [[x0 + nw, y0]];
  if (C.tr) P.push([b.x1 - C.tr[0], y0], [b.x1 - C.tr[0], y0 + C.tr[1]], [b.x1, y0 + C.tr[1]]);
  else P.push([b.x1, y0]);
  P.push([b.x1, b.y1]);
  if (badge && C.edge === 'top') {
    const nx = badge.box.x + badge.box.w + B.notchR, ny = badge.box.y - B.notchT;
    P.push([nx, b.y1], [nx, ny], [x0, ny]);
  } else if (C.bl) P.push([x0 + C.bl[0], b.y1], [x0 + C.bl[0], b.y1 - C.bl[1]], [x0, b.y1 - C.bl[1]]);
  else P.push([x0, b.y1]);
  P.push([x0, y0 + nh], [x0 + nw, y0 + nh]);
  return P;
}
export const cardD = (S: Spec, P: Pt[]) => roundPoly(P, S.card.r);

/* ---------- bands: 2 columns × rows of texture / solid cells per group ---------- */
export const BAND_TEX = { x: 27, w: 27, h: 26 };          // one texture cell of /momo/bands.png
export function bandCells(S: Spec) {
  const B = S.bands, cw = B.w / 2;
  return B.groups.map(([y, h]) => ({ y, ch: h / B.rows, n: B.rows * 2, cw }));
}

/* ---------- background waves: stripes over the whole frame, alpha ramp along x ---------- */
export function wavesD(S: Spec) {
  const V = S.waves, f = (v: number) => +v.toFixed(1), k0 = Math.floor((-V.amp - V.th - V.y0) / V.period), k1 = Math.ceil((S.H + V.amp + V.th - V.y0) / V.period);
  const xs: number[] = []; for (let x = V.a - 12; x < S.W + 12; x += 12) xs.push(x);
  const c = (x: number, k: number) => V.y0 + V.period * k + V.amp * Math.sin(2 * Math.PI * (x - V.x0) / V.len);
  let d = '';
  for (let k = k0; k <= k1; k++) {
    d += xs.map((x, i) => `${i ? 'L' : 'M'}${f(x)} ${f(c(x, k) - V.th / 2)}`).join(' ');
    d += ' ' + xs.slice().reverse().map(x => `L${f(x)} ${f(c(x, k) + V.th / 2)}`).join(' ') + ' Z ';
  }
  return d;
}
/** alpha stops of the ramp ((x − a)/(b − a))^pow, as [offset 0..1 along a → b, alpha] */
export const waveStops = (S: Spec) => Array.from({ length: 9 }, (_, i) => [i / 8, Math.pow(i / 8, S.waves.pow)] as [number, number]);

/* ---------- _perf motion: pure functions of the slide time t, timings read per frame on ad 35 (vuong @25 fps), in
   Spec.motion:
     card   its top edge rises to `raised` (0.02 – 0.48 s, cubic-bezier(.1,1,.5,1)), holds, comes back down (`back`) — a
            step slide keeps it at rest (motion.rest). The KV scales ×(1 + k·p) about the anchor (p = how far the edge
            is raised).
     bands  cells change every 0.1867 s. ---------- */
const upE = cubicBezier(.1, 1, .5, 1);
const eases = new Map<string, (x: number) => number>();
const ease = (b: readonly number[]) => { const k = b.join(); let f = eases.get(k); if (!f) { f = cubicBezier(b[0], b[1], b[2], b[3]); eases.set(k, f); } return f; };
export const M = {
  up: { t0: .02, d: .46 }, stagger: .08, flash: .25,
  open: .46, slide: { delay: .08, d: .26 }, lift: { up: .12, hold: .20, down: .12 },
  cta: { d: .3, peak: 13.5, settleAt: .53, settle: .34 },
  bandTick: .18667,
};

/* ---------- card + KV ---------- */
/** how far the card's free edge is raised: 0 at rest, 1 at `raised` */
export function raise(S: Spec, t: number) {
  if (S.motion.rest) return 0;
  const B = S.motion.back, back = ease(B.ease)(ph(t, B.t0, B.d));
  if (t < B.t0) return S.motion.startRaised ? 1 : upE(ph(t, M.up.t0, M.up.d));
  return 1 - back;
}
/** edge position (top or left) and the KV scale about the anchor; for a top edge the scale grows enough to cover
    the raised card when the KV box is short */
export function cardFrame(S: Spec, rest: number, t: number, vis: { x: number; y: number }) {
  const p = raise(S, t), C = S.card, edge = lerp(rest, C.raised, p);
  let kMax = 1 + C.k;
  if (C.edge === 'top') kMax = Math.max(kMax, (C.anchor[1] - C.raised) / (C.anchor[1] - vis.y));
  else kMax = Math.max(kMax, (C.anchor[0] - C.raised) / (C.anchor[0] - vis.x));
  return { p, edge, s: lerp(1, kMax, p) };
}

/* ---------- bands ---------- */
export const bandTick = (t: number) => Math.floor(Math.max(0, t - .005) / M.bandTick);
/** solid cells come in vertical runs of up to 3 (a column is cut in runs at a random offset, ~40 % of the runs solid);
    a new draw each tick (seeded) */
export function bandSolid(tick: number, g: number, cell: number) {
  const col = cell & 1, row = cell >> 1, off = Math.floor(hash(tick * 389 + g * 53 + col * 7 + 1) * 3);
  return hash(tick * 7919 + g * 131 + col * 17 + Math.floor((row + off) / 3) * 29 + 3) < .4;
}

/* ---------- the step slide's frame: stepLayout (above) once per slide, perfAt at slide time t ---------- */
type Size = { w: number; h: number } | null;
export type Sizes = { logo: Size; partner: Size; badgeIcon: Size };
/** the values a layout reads (a slide can pass just these: stepValues) */
export type LayoutValues = { headline: string; sub: string; cta: string; badge: string; theme: string; bg: string; wave: string; ctaColor: string;
  style: string; textX: string; headSize: string; subSize: string; subWeight: string; cardBox: string; logoY: string };
export type PerfLayout = ReturnType<typeof stepLayout>;

/** slide timing: text0 = when the first row starts (default: the format's, after the opening card move);
    rest = the card is at rest from t = 0 */
export type Timing = { text0?: number; rest?: boolean };
export const retime = (S: Spec, o?: Timing): Spec => !o ? S : { ...S, motion: { ...S.motion, text0: o.text0 ?? S.motion.text0, rest: o.rest ?? S.motion.rest } };

/** the card + KV state at slide time t (the step rows come from stepRows: the _perf text / chip / CTA frames are not
    used by a step slide) */
export function perfAt(L: PerfLayout, t: number, timing?: Timing) {
  const S = retime(L.S, timing), { card } = L, rest = S.card.edge === 'top' ? card.y0 : card.x0;
  const cf = cardFrame(S, rest, t, L.vis);
  const pts = cardPts(S, card, cf.edge, L.badge);
  return {
    cf, pts, d: cardD(S, pts),
    tick: bandTick(t),
    /** KV offset (entered() adds the card's rise into the step slide) */
    kvDy: 0,
  };
}
export type PerfFrame = ReturnType<typeof perfAt>;

/* ---------- paint ---------- */
/** chip face stripes "/" (ad 35, chip 60 px tall: period 18.7, dark 7, first dark band 6 px in) */
export const CHIP_ST = (h: number) => ({ period: h * .311, dark: h * .117, phase: h * .1, radius: h * .055 });

/** fonts to load before drawing: Display (headline, chips, CTA), Sans 400–700 (subline weights, badge 500) */
export const PERF_FONTS = ['400 70px "Momo Trust Display"', '400 30px "Momo Trust Sans"', '500 30px "Momo Trust Sans"', '600 30px "Momo Trust Sans"', '700 30px "Momo Trust Sans"'];
