/* Render (canvas) version of Scene.tsx — same pieces, same order; the scene.module.css rule each piece mirrors is named
   next to it. */
import type { DrawFn, SceneImages } from '../../scenes/_kit/types';
import { drawFit } from '../../scenes/_kit/canvas';
import { stripes } from '../../scenes/_momo/cover.canvas';
import { BAND_TEX } from '../../scenes/_banner/layout';
import { fontStr, measureW, type Run, QR_TEXT, type CardText, type CardValues, type Row, type Seg, type QrLook, CARD, CHIP, CTA, QR_FILL, qrLook, CW, CH, LOGO, QR, TEXT, bandCells, cardPath, cardRows, cardTop, chipReveal, ctaDepth, ctaGeom, qrScale, rowColor, sideStripes, stripesD } from './shared';
import type { Values } from './config';

type Ctx = CanvasRenderingContext2D;
const paths = new Map<string, Path2D>();
const path = (d: string) => {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    if (paths.size > 100) paths.clear();
    paths.set(d, p);
  }
  return p;
};
const rr = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
/** a run of text at its baseline (.run) */
function fillRun(ctx: Ctx, r: Run) {
  ctx.font = fontStr(r.f, r.size, r.weight); ctx.fillStyle = r.color; ctx.fillText(r.text, r.x, r.base);
}

type Keys = { fill: string; qr: string; logo: string };

/** a chip of a row: striped box opened from its centre (.chip clip, .chipFace), its white word (.run.white) */
function drawChipSeg(ctx: Ctx, t: number, r: Row, s: Seg, L: QrLook) {
  const T = TEXT;
  const h = T.chip.h * r.size, y = r.base - T.chip.up * r.size, st = CHIP.st(h), cx = s.x + s.w / 2, half = s.w * chipReveal(t, r) / 2;
  if (half <= 0) return;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - half, y, half * 2, h); ctx.clip();               // .chip
  ctx.save(); rr(ctx, s.x, y, s.w, h, st.radius); ctx.clip();                                // .chipFace
  ctx.fillStyle = L.chip; ctx.fillRect(s.x, y, s.w, h); stripes(ctx, s.x, y, s.w, h, st, L.chipStripe);   // .slide --chip / --chipStripe
  ctx.restore();
  fillRun(ctx, { x: s.x + T.chip.pad * r.size, base: r.base, text: s.text, f: r.f, size: r.size, weight: r.w, color: '#ffffff' });   // .run.white
  ctx.restore();
}
/** text rows: plain runs (.run) and chips */
function drawRows(ctx: Ctx, t: number, rows: Row[], ink: string, L: QrLook) {
  for (const r of rows) for (const s of r.segs) {
    if (s.chip) {
      drawChipSeg(ctx, t, r, s, L);
      continue;
    }
    const c = rowColor(t, r, ink, L.flash);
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
function drawCtaBtn(ctx: Ctx, t: number, v: CardValues, L: QrLook) {
  const d = ctaDepth(t);
  if (d != null && v.cta) {
    const g = ctaGeom(d), C = CTA, fy = g.fy;
    if (d > .3) {     // .ctaSide: hull polygon, base colour + white "/" stripes
      ctx.save(); ctx.beginPath();
      ctx.moveTo(g.fx, fy); ctx.lineTo(g.fx + C.w, fy); ctx.lineTo(g.fx + C.w + g.dx, fy + g.dy); ctx.lineTo(g.fx + C.w + g.dx, fy + C.h + g.dy);
      ctx.lineTo(g.fx + g.dx, fy + C.h + g.dy); ctx.lineTo(g.fx, fy + C.h); ctx.closePath(); ctx.clip();
      ctx.fillStyle = L.ctaSide; ctx.fillRect(g.fx, fy, C.w + g.dx, C.h + g.dy);
      stripes(ctx, g.fx, fy, C.w + g.dx, C.h + g.dy, sideStripes(C.h), C.sideStripe);
      ctx.restore();
    }
    rr(ctx, g.fx, fy, C.w, C.h, C.r); ctx.fillStyle = L.ctaFace; ctx.fill();          // .ctaFace
    // .ctaLine: border 2.5 px (box-sizing border-box) inset 3 px: stroke on its centre line
    rr(ctx, g.fx + 3 + 1.25, fy + 3 + 1.25, C.w - 6 - 2.5, C.h - 6 - 2.5, C.r - 2 - 1.25); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    fillRun(ctx, { x: g.fx + C.w / 2 - measureW(v.cta, C.f, C.size, C.w8) / 2, base: fy + (C.base - C.y), text: v.cta, f: C.f, size: C.size, weight: C.w8, color: '#ffffff' });   // .run.white
  }
}
/** .band: .solid / .tex (2nd texture cell scaled to the cell) */
function drawBandCells(ctx: Ctx, t: number, img: SceneImages, L: QrLook) {
  for (const c of bandCells(t)) {
    if (c.solid) { ctx.fillStyle = L.band; ctx.fillRect(c.x, c.y, c.w, c.h); }
    else if (img.bands) ctx.drawImage(img.bands, BAND_TEX.w, 0, BAND_TEX.w, BAND_TEX.h, c.x, c.y, c.w, c.h);
  }
}

/** images: fill / qr / logo under these keys, bands texture under `bands` */
function drawCardSlide(ctx: Ctx, t: number, img: SceneImages, v: CardValues, L: QrLook, keys: Keys = { fill: 'fill', qr: 'qr', logo: 'logo' }, ct: CardText = QR_TEXT) {
  const top = cardTop(t), dy = top - CARD.top, rows = cardRows(v.headline, ct, v.sub ?? ''), B = CARD.box;
  ctx.fillStyle = L.bg; ctx.fillRect(0, 0, CW, CH);                   // .slide
  ctx.fillStyle = L.stripe; ctx.fill(path(stripesD()));               // .ground / .groundStripes

  // card (gradient map riding with the top edge); the content sits in its final place, clipped by the card
  ctx.save(); ctx.clip(path(cardPath(top)));                           // .cardClip
  const fill = v.fill === QR_FILL ? img.fillSet ?? img[keys.fill] : img[keys.fill];     // the default gradient: in the colour set
  if (v.fill && fill) ctx.drawImage(fill, B.x, B.y + dy, B.w, B.h);     // .fill
  drawRows(ctx, t, rows, v.ink, L);
  drawQr(ctx, t, img, v, keys);
  drawCtaBtn(ctx, t, v, L);
  ctx.restore();

  drawBandCells(ctx, t, img, L);
  if (v.logo && img[keys.logo]) ctx.drawImage(img[keys.logo], LOGO.x, LOGO.y, LOGO.w, LOGO.h);   // .logo
}

export const draw: DrawFn<Values> = (ctx, t, img, v) => drawCardSlide(ctx, t, img, v, qrLook(v.theme));
