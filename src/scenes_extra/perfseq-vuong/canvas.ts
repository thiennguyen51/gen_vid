/* Render (canvas) version of Scene.tsx — same pieces, same order; the scene.module.css rule each piece mirrors is
   named next to it. */
import { imageKey, parseImages, type DrawFn, type SceneImages } from '../_kit/types';
import { drawFit, scaleAbout } from '../_kit/canvas';
import { stripes } from '../_momo/cover.canvas';
import {
  fontStr, measureW, type Run, parseSlides, slideAt, stepSize, stepValues, KV_VUONG,
  QR_TEXT, INTRO_TEXT, type CardText, type CardValues, type Row, type Seg, BANDS, BG, CARD, CHIP, CTA, CW, CH, LOGO, QR, TEXT, cardBandCells, cardPath, cardRows, cardTop, chipReveal, ctaDepth, ctaGeom, qrScale, rowColor, sideStripes, stripesD,
  STEP_GEOM, enterDy, entered, stepLayoutCached, stepRows, type KvGeom, type StepGeom,
  BAND_SOLID, BAND_TEX, bandCells, bandSolid, waveStops, wavesD, perfAt, CHIP_ST, type LayoutValues, type PerfFrame, type PerfLayout, type PFmt,
} from './shared';
import type { Values } from './config';

type Ctx = CanvasRenderingContext2D;
const paths = new Map<string, Path2D>();
const path = (d: string) => {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    if (paths.size > 200) paths.clear();
    paths.set(d, p);
  }
  return p;
};
const rr = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const rgba = (c: string, a: number) => { const n = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return `rgba(${n.join(',')},${a})`; };
const sizeOf = (im?: HTMLImageElement) => im ? { w: im.naturalWidth, h: im.naturalHeight } : null;
/** a run of text at its baseline (.run) */
function fillRun(ctx: Ctx, r: Run) {
  ctx.font = fontStr(r.f, r.size, r.weight); ctx.fillStyle = r.color; ctx.fillText(r.text, r.x, r.base);
}

/* ---------- card slide (CardSlide) ---------- */
type Keys = { fill: string; qr: string; logo: string };

/** a chip of a row: striped box opened from its centre (.chip clip, .chipFace), its white word (.run.white) */
function drawChipSeg(ctx: Ctx, t: number, r: Row, s: Seg) {
  const T = TEXT;
  const h = T.chip.h * r.size, y = r.base - T.chip.up * r.size, st = CHIP.st(h), cx = s.x + s.w / 2, half = s.w * chipReveal(t, r) / 2;
  if (half <= 0) return;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - half, y, half * 2, h); ctx.clip();               // .chip
  ctx.save(); rr(ctx, s.x, y, s.w, h, st.radius); ctx.clip();                                // .chipFace
  ctx.fillStyle = CHIP.base; ctx.fillRect(s.x, y, s.w, h); stripes(ctx, s.x, y, s.w, h, st, CHIP.stripe);   // .slide --chip / --chipStripe
  ctx.restore();
  fillRun(ctx, { x: s.x + T.chip.pad * r.size, base: r.base, text: s.text, f: r.f, size: r.size, weight: r.w, color: '#ffffff' });   // .run.white
  ctx.restore();
}
/** text rows: plain runs (.run) and chips */
function drawRows(ctx: Ctx, t: number, rows: Row[], ink: string) {
  for (const r of rows) for (const s of r.segs) {
    if (s.chip) {
      drawChipSeg(ctx, t, r, s);
      continue;
    }
    const c = rowColor(t, r, ink);
    if (c) fillRun(ctx, { x: s.x, base: r.base, text: s.text, f: r.f, size: r.size, weight: r.w, color: c });   // .run
  }
}
/** .qr: white rounded square scaled about its centre, .qrCode inside */
function drawQr(ctx: Ctx, t: number, img: SceneImages, v: CardValues, keys: Keys) {
  const qs = qrScale(t);
  if (qs > 0 && v.qr) {
    const cx = QR.x + QR.s / 2, cy = QR.y + QR.s / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(qs, qs); ctx.translate(-cx, -cy);
    rr(ctx, QR.x, QR.y, QR.s, QR.s, QR.r); ctx.fillStyle = '#ffffff'; ctx.fill();                // .qr
    if (v.qr && img[keys.qr]) drawFit(ctx, img[keys.qr], QR.inner.x, QR.inner.y, QR.inner.s, QR.inner.s);   // .qrCode
    ctx.restore();
  }
}
/** CTA button: striped 3D side, face, inner white line, label */
function drawCtaBtn(ctx: Ctx, t: number, v: CardValues) {
  const d = ctaDepth(t);
  if (d != null && v.cta) {
    const g = ctaGeom(d), C = CTA, fy = g.fy;
    if (d > .3) {     // .ctaSide: hull polygon, base colour + white "/" stripes
      ctx.save(); ctx.beginPath();
      ctx.moveTo(g.fx, fy); ctx.lineTo(g.fx + C.w, fy); ctx.lineTo(g.fx + C.w + g.dx, fy + g.dy); ctx.lineTo(g.fx + C.w + g.dx, fy + C.h + g.dy);
      ctx.lineTo(g.fx + g.dx, fy + C.h + g.dy); ctx.lineTo(g.fx, fy + C.h); ctx.closePath(); ctx.clip();
      ctx.fillStyle = C.side; ctx.fillRect(g.fx, fy, C.w + g.dx, C.h + g.dy);
      stripes(ctx, g.fx, fy, C.w + g.dx, C.h + g.dy, sideStripes(C.h), C.sideStripe);
      ctx.restore();
    }
    rr(ctx, g.fx, fy, C.w, C.h, C.r); ctx.fillStyle = C.face; ctx.fill();          // .ctaFace
    // .ctaLine: border 2.5 px (box-sizing border-box) inset 3 px: stroke on its centre line
    rr(ctx, g.fx + 3 + 1.25, fy + 3 + 1.25, C.w - 6 - 2.5, C.h - 6 - 2.5, C.r - 2 - 1.25); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    fillRun(ctx, { x: g.fx + C.w / 2 - measureW(v.cta, C.f, C.size, C.w8) / 2, base: fy + (C.base - C.y), text: v.cta, f: C.f, size: C.size, weight: C.w8, color: '#ffffff' });   // .run.white
  }
}
/** .band: .solid / .tex (2nd texture cell scaled to the cell) */
function drawBandCells(ctx: Ctx, t: number, img: SceneImages) {
  for (const c of cardBandCells(t)) {
    if (c.solid) { ctx.fillStyle = BANDS.solid; ctx.fillRect(c.x, c.y, c.w, c.h); }
    else if (img.bands) ctx.drawImage(img.bands, BAND_TEX.w, 0, BAND_TEX.w, BAND_TEX.h, c.x, c.y, c.w, c.h);
  }
}

/** images: fill / qr / logo under these keys, bands texture under `bands` */
function drawCardSlide(ctx: Ctx, t: number, img: SceneImages, v: CardValues, keys: Keys = { fill: 'fill', qr: 'qr', logo: 'logo' }, ct: CardText = QR_TEXT) {
  const top = cardTop(t), dy = top - CARD.top, rows = cardRows(v.headline, ct, v.sub ?? ''), B = CARD.box;
  ctx.fillStyle = BG.color; ctx.fillRect(0, 0, CW, CH);                // .slide
  ctx.fillStyle = BG.stripe; ctx.fill(path(stripesD()));              // .ground / .groundStripes

  // card (gradient map riding with the top edge); the content sits in its final place, clipped by the card
  ctx.save(); ctx.clip(path(cardPath(top)));                           // .cardClip
  if (v.fill && img[keys.fill]) ctx.drawImage(img[keys.fill], B.x, B.y + dy, B.w, B.h);     // .fill
  drawRows(ctx, t, rows, v.ink);
  drawQr(ctx, t, img, v, keys);
  drawCtaBtn(ctx, t, v);
  ctx.restore();

  drawBandCells(ctx, t, img);
  if (v.logo && img[keys.logo]) ctx.drawImage(img[keys.logo], LOGO.x, LOGO.y, LOGO.w, LOGO.h);   // .logo
}

/* ---------- the _perf pieces a step slide draws (PerfBackground, PerfCard, PerfBadge, PerfBands) ---------- */
type Pic = HTMLImageElement | undefined;

/** PerfBackground: colour (.bg), waves */
function drawBackground(ctx: Ctx, L: PerfLayout) {
  const { S, th } = L;
  ctx.fillStyle = th.bg; ctx.fillRect(0, 0, S.W, S.H);                                    // .bg
  // .waves: <path> with the alpha ramp gradient (.waveStop)
  const V = S.waves, g = ctx.createLinearGradient(V.a, 0, V.b, 0);
  waveStops(S).forEach(([o, a]) => g.addColorStop(o, rgba(th.wave, a)));
  ctx.fillStyle = g; ctx.fill(path(wavesD(S)));
}
/** KvLayer: run fn with the KV motion applied (frame coordinates, scale about the anchor) */
function withKv(ctx: Ctx, L: PerfLayout, F: PerfFrame, fn: (ctx: Ctx) => void) {
  const A = L.S.card.anchor;
  ctx.save(); ctx.translate(0, F.kvDy); scaleAbout(ctx, A[0], A[1], F.cf.s); fn(ctx); ctx.restore();
}
type KvDraw = ((ctx: Ctx) => void) | null;
/** PerfCard: .card clip filled with the wave colour, KV inside */
function drawFramedCard(ctx: Ctx, L: PerfLayout, F: PerfFrame, k: KvDraw) {
  const { S, th } = L;
  ctx.save(); ctx.clip(path(F.d));                               // .card
  ctx.fillStyle = th.wave; ctx.fillRect(0, 0, S.W, S.H);
  if (k) withKv(ctx, L, F, k);
  ctx.restore();
}
/** PerfCard: card clip + backdrop + KV (kv(ctx) drawn in the KV layer inside the clip), then the pop-out (popKv) above
    it, unclipped */
function drawCard(ctx: Ctx, L: PerfLayout, F: PerfFrame, kv?: (ctx: Ctx) => void, popKv?: (ctx: Ctx) => void) {
  const k = kv ?? null, pk = popKv ?? null;
  drawFramedCard(ctx, L, F, k);
  if (pk) withKv(ctx, L, F, pk);
}
/** PerfBadge: the icon picture (.badgeIcon) */
function drawBadge(ctx: Ctx, L: PerfLayout, icon?: Pic) {
  const B = L.badge;
  if (!B) return;
  if (icon) ctx.drawImage(icon, B.box.x, B.box.y, B.box.w, B.box.h);
}
/** PerfBands (img.bands = /momo/bands.png): .bandSolid / .stepBand cells */
function drawBands(ctx: Ctx, L: PerfLayout, F: PerfFrame, bands?: Pic) {
  const { S } = L;
  bandCells(S).forEach((g, gi) => { for (let i = 0; i < g.n; i++) {
    const x = S.bands.x + (i & 1) * g.cw, y = g.y + (i >> 1) * g.ch;
    if (bandSolid(F.tick, gi, i)) { ctx.fillStyle = BAND_SOLID; ctx.fillRect(x, y, g.cw, g.ch + .5); }
    else if (bands) ctx.drawImage(bands, BAND_TEX.x, 0, BAND_TEX.w, BAND_TEX.h, x, y, g.cw, g.ch + .5);
  } });
}

/* ---------- step slide (StepSlide) ---------- */
/** a step slide at slide time lt (the StepSlide props, with the loaded pictures) */
type StepDraw = {
  fmt: PFmt; lt: number; v: LayoutValues; size: number; g: StepGeom;
  kv: HTMLImageElement | undefined; K: KvGeom; logo: HTMLImageElement | undefined; enter: number;
};
function drawStepSlide(ctx: Ctx, img: SceneImages, { fmt, lt, v, size, g, kv, K, logo, enter }: StepDraw) {
  const L = stepLayoutCached(fmt, v, { logo: null, partner: null, badgeIcon: sizeOf(logo) }, size, g);
  const F = entered(L, perfAt(L, lt, { text0: 0, rest: true }), enter), rows = stepRows(L, lt), th = L.th;
  drawBackground(ctx, L);
  for (const r of rows) {
    for (const u of r.runs) fillRun(ctx, { x: u.x, base: r.base + r.dy, text: u.text, f: u.fam, size: r.size, weight: u.w, color: r.color });   // .run
    const c = r.chip;
    if (c && c.open > 0) {
      const st = CHIP_ST(c.h), half = c.w * c.open / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(c.x + c.w / 2 - half, c.top, half * 2, c.h); ctx.clip();     // .chip
      ctx.save(); ctx.beginPath(); ctx.roundRect(c.x, c.top, c.w, c.h, st.radius); ctx.clip();          // .chipFace
      ctx.fillStyle = th.chip; ctx.fillRect(c.x, c.top, c.w, c.h); stripes(ctx, c.x, c.top, c.w, c.h, st, th.stripe);   // --chip / --chipStripe
      ctx.restore();
      fillRun(ctx, { x: c.textX, base: r.base + r.dy, text: c.text, f: 'D', size: r.size, weight: 400, color: '#ffffff' });   // .run.white
      ctx.restore();
    }
  }
  drawCard(ctx, L, F,
    kv ? c => c.drawImage(kv, K.box.x, K.box.y, K.box.w, K.box.h) : undefined,     // .kv
    kv ? c => {     // .pop (top corners rounded) + .kv inside
      const P = K.phone;
      c.save(); c.beginPath(); c.roundRect(P.x, P.y, P.w, P.h, [P.r, P.r, 0, 0]); c.clip();
      c.drawImage(kv, K.box.x, K.box.y, K.box.w, K.box.h); c.restore();
    } : undefined);
  drawBadge(ctx, L, logo);
  drawBands(ctx, L, F, img.bands);
}

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const slides = parseSlides(v.slides), { s, lt, prev, kv: kvi } = slideAt(slides, t);
  if (!s) return;
  if (s.type === 'step') {
    const enter = !prev || prev.type !== 'step' ? enterDy(lt) : 0, kv = parseImages(v.kvs)[kvi] ? img[imageKey('kvs', kvi)] : undefined;
    drawStepSlide(ctx, img, { fmt: 'vuong', lt, v: stepValues(s, v), size: stepSize(s, v), g: STEP_GEOM.vuong!, kv, K: KV_VUONG, logo: v.logo ? img.logo : undefined, enter });
    return;
  }
  const qr = s.type === 'qr';
  drawCardSlide(ctx, lt, img, { headline: s.head, sub: qr ? '' : s.sub, qr: qr ? v.qr : '', cta: qr ? s.sub : '', ink: '#000000', fill: v.fill, logo: v.logo },
    { fill: 'fill', qr: 'qr', logo: 'logo' }, qr ? QR_TEXT : INTRO_TEXT);
};
