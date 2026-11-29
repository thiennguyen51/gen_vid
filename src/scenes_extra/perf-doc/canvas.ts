/* Render (canvas) version of Scene.tsx — the same pieces, same order, numbers 1:1 with its inline styles and the
   scene.module.css rules named next to them (doc frame, 1080×1920). */
import type { DrawFn, SceneImages } from '../../scenes/_kit/types';
import { drawFit, scaleAbout } from '../../scenes/_kit/canvas';
import { sideHull, sideStripes } from '../../scenes/_momo/motion';
import { stripes } from '../../scenes/_momo/cover.canvas';
import { BADGE_INK, BAND_SOLID, BAND_TEX, CHIP_ST, DARK_BORDER, DARK_FILL, RED_CARD, bandCells, bandSolid, ctaGeom, fontCss, perfAt, perfLayoutCached, textOverCard, waveStops, wavesD, type Chip, type PerfFrame, type PerfLayout, type Theme } from './shared';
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
const polyPath = (ctx: Ctx, P: [number, number][], ox = 0, oy = 0) => { ctx.beginPath(); P.forEach(([x, y], i) => i ? ctx.lineTo(ox + x, oy + y) : ctx.moveTo(ox + x, oy + y)); ctx.closePath(); };
const sizeOf = (im?: HTMLImageElement) => im ? { w: im.naturalWidth, h: im.naturalHeight } : null;
const rgba = (c: string, a: number) => { const n = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return `rgba(${n.join(',')},${a})`; };
/** Text (.display / .sans): fillText at the baseline; w = font weight (default 400) */
type TextRun = { text: string; x: number; base: number; fam: 'D' | 'S'; size: number; color: string; w?: number };
function text(ctx: Ctx, r: TextRun) {
  ctx.font = fontCss(r.fam, r.size, r.w ?? 400); ctx.fillStyle = r.color; ctx.fillText(r.text, r.x, r.base);
}
function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, color: string) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, r)); ctx.fillStyle = color; ctx.fill();
}

/* ---------- chip (ChipView) ---------- */
/** .chipFace: theme colour + stripes, radius CHIP_ST */
function face(ctx: Ctx, c: Chip, x: number, y: number, th: Theme) {
  const st = CHIP_ST(c.h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, c.w, c.h, st.radius); ctx.clip();
  ctx.fillStyle = th.chip; ctx.fillRect(x, y, c.w, c.h);
  stripes(ctx, x, y, c.w, c.h, st, th.stripe);
  ctx.restore();
}
function drawChip(ctx: Ctx, c: Chip, base: number, size: number, f: PerfFrame['chips'][number]['f'], th: Theme) {
  const top = c.top + f.dy, b = base + f.dy;
  if (f.lift) {
    const L = f.lift, bx = c.x - L.dx, by = top - L.dy;
    ctx.save();                                                    // .chipSide
    polyPath(ctx, sideHull(c.w, c.h, L.dx, L.dy), bx, by); ctx.clip();
    ctx.fillStyle = th.stripe; ctx.fillRect(bx, by, c.w + L.dx, c.h + L.dy);
    stripes(ctx, bx, by, c.w + L.dx, c.h + L.dy, sideStripes(c.h), th.chip);
    ctx.restore();
    face(ctx, c, bx, by, th);
    ctx.beginPath(); ctx.roundRect(bx, by, c.w, c.h, CHIP_ST(c.h).radius);      // .chipBorder (centred on the face edge)
    ctx.lineWidth = L.bw; ctx.strokeStyle = `rgba(255,255,255,${L.border})`; ctx.stroke();
    text(ctx, { text: c.text, x: c.textX - L.dx, base: b - L.dy, fam: 'D', size, color: '#fff' });
    return;
  }
  if (f.open <= 0) return;
  const cx = c.x + c.w / 2, half = c.w * f.open / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - half, top - 2, half * 2, c.h + 4); ctx.clip();   // .chipClip
  face(ctx, c, c.x, top, th);
  text(ctx, { text: c.text, x: c.textX + f.slide, base: b, fam: 'D', size, color: '#fff' });
  ctx.restore();
}

/* ---------- CTA (CtaView) ---------- */
function drawCtaAt(ctx: Ctx, L: PerfLayout, d: number) {
  const g = ctaGeom(L, d), th = L.th, c = L.tl.cta!;
  if (g.side) {                                                    // .ctaSide
    ctx.save();
    polyPath(ctx, sideHull(c.w, c.h, g.dx, g.dy), g.fx, g.fy); ctx.clip();
    ctx.fillStyle = th.ctaSide; ctx.fillRect(g.fx, g.fy, c.w + g.dx, c.h + g.dy);
    stripes(ctx, g.fx, g.fy, c.w + g.dx, c.h + g.dy, sideStripes(c.h), th.ctaSideStripe);
    ctx.restore();
  }
  rr(ctx, g.fx, g.fy, c.w, c.h, g.r, th.cta);                     // .ctaFace (radius 5); .ctaLine: border 2px #fff, 2 px in, radius 3
  const i0 = g.rim, i1 = g.rim + g.line;
  rr(ctx, g.fx + i0, g.fy + i0, c.w - 2 * i0, c.h - 2 * i0, g.r - i0, '#fff');
  rr(ctx, g.fx + i1, g.fy + i1, c.w - 2 * i1, c.h - 2 * i1, g.r - i1, th.cta);
  text(ctx, { text: c.text, x: c.textX + g.fx - c.x, base: c.base + g.fy - c.y, fam: 'D', size: c.size, color: '#fff' });
}

/* ---------- pieces ---------- */
type Pic = HTMLImageElement | undefined;

/** PerfBackground: colour, Tết clouds (img.tet), waves */
function drawBackground(ctx: Ctx, L: PerfLayout, tet?: Pic) {
  const { S, th } = L;
  ctx.fillStyle = L.style === 'dark' ? '#000' : th.bg; ctx.fillRect(0, 0, S.W, S.H);     // .bgDark / .bg
  if (L.style === 'tet' && tet) drawFit(ctx, tet, 0, 0, S.W, S.H, 'cover');               // .tet
  if (L.framed) {                                                  // .waves: <path> with the alpha ramp gradient (.waveStop)
    const V = S.waves, g = ctx.createLinearGradient(V.a, 0, V.b, 0);
    waveStops(S).forEach(([o, a]) => g.addColorStop(o, rgba(th.wave, a)));
    ctx.fillStyle = g; ctx.fill(path(wavesD(S)));
  }
}
/** PerfText: rows + chips */
function drawText(ctx: Ctx, L: PerfLayout, F: PerfFrame) {
  for (const p of F.pieces) text(ctx, { text: p.text, x: p.x, base: p.base + p.dy, fam: p.fam, size: p.size, color: p.color, w: p.w });
  for (const { l, c, f } of F.chips) drawChip(ctx, c, l.base, l.size, f, L.th);
}
/** PerfCta */
function drawCta(ctx: Ctx, L: PerfLayout, F: PerfFrame) { if (F.cta != null) drawCtaAt(ctx, L, F.cta); }
/** KvLayer: run fn with the KV motion applied (frame coordinates, scale about the anchor) */
function withKv(ctx: Ctx, L: PerfLayout, F: PerfFrame, fn: (ctx: Ctx) => void) {
  const A = L.S.card.anchor;
  ctx.save(); ctx.translate(0, F.kvDy); scaleAbout(ctx, A[0], A[1], F.cf.s); fn(ctx); ctx.restore();
}
type KvDraw = ((ctx: Ctx) => void) | null;
/** the KV drawing: the visual picture over the KV box */
function kvDraw(L: PerfLayout, visual?: Pic): KvDraw {
  const { vis } = L;
  return visual ? (g: Ctx) => drawFit(g, visual, vis.x, vis.y, vis.w, vis.h, L.framed || L.darkCard ? 'cover' : 'contain') : null;
}
/** the pop-out drawing: the pop picture over the KV box */
function popDraw(L: PerfLayout, pop?: Pic): KvDraw {
  const { vis } = L;
  return pop ? (g: Ctx) => drawFit(g, pop, vis.x, vis.y, vis.w, vis.h, 'cover') : null;
}
/** PerfCard dark: .darkCard clip, .darkFill, KV, .darkBorder, pop-out */
function drawDarkCard(ctx: Ctx, L: PerfLayout, F: PerfFrame, k: KvDraw, pk: KvDraw) {
  const { S } = L, c = L.card;
  ctx.save(); ctx.clip(path(F.d));
  const g = ctx.createLinearGradient(0, c.y0, 0, c.y1); DARK_FILL.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g; ctx.fillRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
  if (k) withKv(ctx, L, F, k);
  ctx.restore();
  ctx.lineWidth = S.dark!.card.border; ctx.strokeStyle = DARK_BORDER; ctx.stroke(path(F.d));
  if (pk) withKv(ctx, L, F, pk);
}
/** PerfCard framed: .card clip, wave colour (+ .red gradient), KV */
function drawFramedCard(ctx: Ctx, L: PerfLayout, F: PerfFrame, k: KvDraw) {
  const { S, th } = L;
  ctx.save(); ctx.clip(path(F.d));                               // .card
  ctx.fillStyle = th.wave; ctx.fillRect(0, 0, S.W, S.H);
  if (L.style === 'red') {                                       // .red
    const g = ctx.createLinearGradient(L.card.x0, 0, L.card.x1, 0); RED_CARD.stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g; ctx.fillRect(L.card.x0, 0, L.card.x1 - L.card.x0, S.H);
  }
  if (k) withKv(ctx, L, F, k);
  ctx.restore();
}
/** PerfCard: card clip + backdrop + KV (the visual picture, drawn in the KV layer inside the clip), then the pop-out
    (pop picture) above it, unclipped */
function drawCard(ctx: Ctx, L: PerfLayout, F: PerfFrame, visual?: Pic, pop?: Pic) {
  const k = kvDraw(L, visual), pk = popDraw(L, pop);
  if (L.darkCard) {
    drawDarkCard(ctx, L, F, k, pk);
    return;
  }
  if (L.framed) drawFramedCard(ctx, L, F, k);
  else if (k) withKv(ctx, L, F, k);
  if (pk) withKv(ctx, L, F, pk);
}
/** PerfLogos (.logo) */
function drawLogos(ctx: Ctx, L: PerfLayout, logo?: Pic, partner?: Pic) {
  const g = L.logos;
  if (g.logo && logo) ctx.drawImage(logo, g.logo.x, g.logo.y, g.logo.w, g.logo.h);
  if (g.partner && partner) ctx.drawImage(partner, g.partner.x, g.partner.y, g.partner.w, g.partner.h);
}
/** PerfBadge: .badge — border --bw (box-sizing: border-box), radius 12; .badgeIcon */
function drawBadge(ctx: Ctx, L: PerfLayout, icon?: Pic) {
  const B = L.badge;
  if (!B) return;
  if (B.image) {
    if (icon) ctx.drawImage(icon, B.box.x, B.box.y, B.box.w, B.box.h);
    return;
  }
  const bw = L.S.badge.border;
  rr(ctx, B.box.x, B.box.y, B.box.w, B.box.h, 12, L.th.chip);
  rr(ctx, B.box.x + bw, B.box.y + bw, B.box.w - 2 * bw, B.box.h - 2 * bw, 12 - bw, '#fff');
  if (B.icon && icon) ctx.drawImage(icon, B.icon.x, B.icon.y, B.icon.w, B.icon.h);
  for (const b of B.lines) text(ctx, { text: b.text, x: b.x, base: b.base, fam: 'S', size: B.size, color: BADGE_INK, w: 500 });
}
/** PerfBands (img.bands = /momo/bands.png): .bandSolid / .band cells */
function drawBands(ctx: Ctx, L: PerfLayout, F: PerfFrame, bands?: Pic) {
  const { S } = L;
  bandCells(S).forEach((g, gi) => { for (let i = 0; i < g.n; i++) {
    const x = S.bands.x + (i & 1) * g.cw, y = g.y + (i >> 1) * g.ch;
    if (bandSolid(F.tick, gi, i)) { ctx.fillStyle = BAND_SOLID; ctx.fillRect(x, y, g.cw, g.ch + .5); }
    else if (bands) ctx.drawImage(bands, BAND_TEX.x, 0, BAND_TEX.w, BAND_TEX.h, x, y, g.cw, g.ch + .5);
  } });
}

/** layout of the values with the loaded pictures (memoised) */
const perfLayoutOf = (v: Values, img: SceneImages) =>
  perfLayoutCached(v, { logo: v.logo ? sizeOf(img.logo) : null, partner: v.partner ? sizeOf(img.partner) : null, badgeIcon: v.badgeIcon ? sizeOf(img.badgeIcon) : null });

/** the whole 6 s ad */
function drawPerf(ctx: Ctx, t: number, img: SceneImages, v: Values) {
  const L = perfLayoutOf(v, img), F = perfAt(L, t), over = textOverCard(L);
  const card = () => drawCard(ctx, L, F, v.visual ? img.visual : undefined, v.pop ? img.pop : undefined);
  drawBackground(ctx, L, img.tet);
  if (over) card();
  drawText(ctx, L, F);
  drawCta(ctx, L, F);
  if (!over) card();
  drawLogos(ctx, L, v.logo ? img.logo : undefined, v.partner ? img.partner : undefined);
  drawBadge(ctx, L, v.badgeIcon ? img.badgeIcon : undefined);
  drawBands(ctx, L, F, img.bands);
}

export const draw: DrawFn<Values> = drawPerf;
