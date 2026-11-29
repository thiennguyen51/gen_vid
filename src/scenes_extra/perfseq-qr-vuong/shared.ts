/* QR end card of the multi-slide perf ads: the full notched card with the text inside it — layout + motion, shared by
   Scene.tsx and canvas.ts.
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
   scene.module.css — change both. */
import type { CSSProperties } from 'react';
import { EASE, cubicBezier, lerp, mix, ph } from '../../scenes/_kit/anim';
import { FD, FS } from '../../scenes/_kit/canvas';
import { palette, roundPoly } from '../../scenes/_banner/layout';
import { recolorUrl } from '../../scenes/_kit/recolor';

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

/* ---------- the card ---------- */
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
export function bandCells(t: number) {
  const cw = BANDS.w / 2, ch = BANDS.gh / BANDS.rows, tick = Math.floor(Math.max(0, t) / BANDS.tick), out: { x: number; y: number; w: number; h: number; solid: boolean }[] = [];
  BANDS.groups.forEach((gy, g) => { for (let i = 0; i < BANDS.rows * 2; i++)
    out.push({ x: BANDS.x + (i & 1) * cw, y: gy + (i >> 1) * ch, w: cw, h: ch + .5, solid: hash(tick * 7919 + g * 131 + i * 17 + 3) < .36 }); });
  return out;
}
export const LOGO = { x: 49, y: 1055, w: 104, h: 97 };      // momo logo in the bottom-left tab

/* ---------- card entrance ---------- */
const riseE = cubicBezier(.2, .4, .1, 1);
export const cardTop = (t: number) => lerp(1150, CARD.top, riseE(ph(t + .07, 0, .58)));
/** card outline with its top edge (and the notch under it) moved to `top` */
export const cardPath = (top: number) => roundPoly(CARD.pts.map(([x, y]) => [x, y < CARD.top + 100 ? y + top - CARD.top : y] as Pt), CARD.r);

/* ---------- text rows: "…" = chip, plain words otherwise ---------- */
/** where the rows go: QR end card = centred (Display 70, row widths 487 / 614 measured, chip 94 px tall from 73.5 px
    above the baseline) */
export type CardText = { align: 'center' | 'left'; x: number; base: number[]; sub?: { base: number; size: number; w: number; t0: number };
  /** intro card: rows from .0 / .04 …, pink until +.17 then → ink in .2 s (black from .25 s on ad 48) */
  early?: boolean };
export const QR_TEXT: CardText = { align: 'center', x: 599, base: [278.5, 372, 466] };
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
export function rowColor(t: number, r: Row, ink: string, flash = FLASH) {
  if (t < r.t0) return null;
  const d = r.flash ? .2 : .175;
  return mix(flash, ink, ph(t, (r.flash ?? .04) + r.t0, d));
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

/** the values the card draws */
export type CardValues = { headline: string; sub?: string; qr: string; cta: string; ink: string; fill: string; logo: string };

/* ---------- colours in the clip's colour set ---------- */
/** the default card gradient (a picked `fill` is used as it is) and the bands artwork, with their source colours */
export const QR_FILL = '/momo/perfseq/card_red.png', QR_BANDS = '/momo/bands.png';
const SRC = { fillLight: '#EA9EB3', fillDark: '#B91A3B', bands: '#FF9DBE' };
const hex = (rgb: string) => '#' + (rgb.match(/\d+/g) ?? []).map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
/** ground, ground stripes, chip, pink flash, bands (+ the default card gradient / bands artwork recoloured) — the CTA keeps its pink:
    the source's own colours for the Hồng set, palette roles for the others */
export function qrLook(theme?: string) {
  if (!theme || theme === 'hong') return { bg: BG.color, stripe: BG.stripe, chip: CHIP.base, chipStripe: CHIP.stripe, flash: FLASH,
    ctaFace: CTA.face, ctaSide: CTA.side, band: BANDS.solid, bandTex: QR_BANDS, fill: QR_FILL };
  const p = palette(theme);
  return {
    bg: p.bg, stripe: hex(mix(p.bg, p.soft, .5)), chip: p.chip, chipStripe: p.flash, flash: p.accent,
    ctaFace: CTA.face, ctaSide: CTA.side, band: p.band,   // the CTA stays MoMo pink in every set (stands out on the card)
    bandTex: recolorUrl({ src: QR_BANDS, from: [SRC.bands, SRC.bands], to: [p.band, p.band] }),
    fill: recolorUrl({ src: QR_FILL, from: [SRC.fillLight, SRC.fillDark], to: [p.wave, p.chip] }),
  };
}
export type QrLook = ReturnType<typeof qrLook>;

