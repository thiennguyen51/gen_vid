/* Render (canvas) version of Banner.tsx — the same pieces, same order. */
import type { SceneImages } from '../_kit/types';
import { drawFit, scaleAbout } from '../_kit/canvas';
import { fontOf } from '../_momo/layout';
import { chipStripes, sideHull, sideStripes } from '../_momo/motion';
import { stripes } from '../_momo/cover.canvas';
import { BAND_SOLID, BAND_TEX, SPECS, bandCells, bannerLines, roundPoly, themeOf, waveFade, wavesD, type Chip, type Fmt } from './layout';
import { CARET, CARET_GHOST, bandSolid, bandTick, cardPts, chipMotion, chipT0, glintPts, textFrame, visualIn } from './motion';
import { logoRect, type Theme } from './Banner';
import type { BannerValues } from './config';

type Ctx = CanvasRenderingContext2D;
const paths = new Map<string, Path2D>();
const path = (d: string) => { let p = paths.get(d); if (!p) { p = new Path2D(d); if (paths.size > 200) paths.clear(); paths.set(d, p); } return p; };
const polyPath = (ctx: Ctx, P: [number, number][], ox = 0, oy = 0) => { ctx.beginPath(); P.forEach(([x, y], i) => i ? ctx.lineTo(ox + x, oy + y) : ctx.moveTo(ox + x, oy + y)); ctx.closePath(); };

function face(ctx: Ctx, c: Chip, x: number, y: number, th: Theme) {
  const st = chipStripes(c.h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, c.w, c.h, st.radius); ctx.clip();
  ctx.fillStyle = th.chip; ctx.fillRect(x, y, c.w, c.h);
  stripes(ctx, x, y, c.w, c.h, st, th.stripe);
  ctx.restore();
}

function drawChip(ctx: Ctx, c: Chip, base: number, size: number, t: number, t0: number, th: Theme) {
  const m = chipMotion(t, t0, c.h);
  ctx.font = fontOf('D', size);
  if (m.lift) {
    const L = m.lift, bx = c.x - L.dx, by = c.top - L.dy;
    ctx.save();
    polyPath(ctx, sideHull(c.w, c.h, L.dx, L.dy), bx, by); ctx.clip();
    ctx.fillStyle = th.stripe; ctx.fillRect(bx, by, c.w + L.dx, c.h + L.dy);
    stripes(ctx, bx, by, c.w + L.dx, c.h + L.dy, sideStripes(c.h), th.chip);
    ctx.restore();
    face(ctx, c, bx, by, th);
    ctx.save(); ctx.beginPath(); ctx.roundRect(bx, by, c.w, c.h, chipStripes(c.h).radius);
    ctx.lineWidth = L.bw; ctx.strokeStyle = `rgba(255,255,255,${L.border})`; ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.fillText(c.text, c.textX - L.dx, base - L.dy);
    return;
  }
  if (m.open <= 0) return;
  const cx = c.x + c.w / 2, half = c.w * m.open / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - half, c.top - 2, half * 2, c.h + 4); ctx.clip();
  face(ctx, c, c.x, c.top, th);
  ctx.fillStyle = '#fff'; ctx.fillText(c.text, c.textX, base);
  if (m.glint !== null) {
    ctx.beginPath(); ctx.roundRect(c.x, c.top, c.w, c.h, chipStripes(c.h).radius); ctx.clip();
    polyPath(ctx, glintPts(c.w, c.h, m.glint), c.x, c.top); ctx.fillStyle = '#fff'; ctx.fill();
  }
  ctx.restore();
}

/** background colour + waves (Waves of Banner.tsx) */
export function drawBackdrop(fmt: Fmt, ctx: Ctx, th: Theme) {
  const S = SPECS[fmt];
  ctx.fillStyle = th.bg; ctx.fillRect(0, 0, S.W, S.H);
  const wf = waveFade(S.W, S.H), gr = ctx.createLinearGradient(wf.x0, wf.y0, wf.x1, wf.y1);
  gr.addColorStop(0, th.wave.replace('rgb(', 'rgba(').replace(')', ',0)')); gr.addColorStop(1, th.wave);
  ctx.fillStyle = gr; ctx.fill(path(wavesD(S.W, S.H)));
}
/** Bands of Banner.tsx — needs `img.bands` */
export function drawBands(fmt: Fmt, ctx: Ctx, t: number, img: SceneImages) {
  const S = SPECS[fmt], bc = bandCells(fmt), tick = bandTick(t);
  bc.groups.forEach((g, gi) => { for (let i = 0; i < g.rows * 2; i++) {
    const x = S.bands.x + (i & 1) * bc.cw, y = g.y + (i >> 1) * bc.ch;
    if (bandSolid(tick, gi, i)) { ctx.fillStyle = BAND_SOLID; ctx.fillRect(x, y, bc.cw, bc.ch + .5); }
    else ctx.drawImage(img.bands, BAND_TEX.w, 0, BAND_TEX.w, BAND_TEX.h, x, y, bc.cw, bc.ch + .5);
  } });
}

export function drawBanner(fmt: Fmt, ctx: Ctx, t: number, img: SceneImages, v: BannerValues) {
  const S = SPECS[fmt], th = themeOf(v.theme), cb = S.card.box;
  drawBackdrop(fmt, ctx, th);

  const vi = visualIn(fmt, t), pts = cardPts(fmt, vi);
  ctx.save();
  if (pts) {
    ctx.clip(path(roundPoly(pts)));
    ctx.fillStyle = th.wave; ctx.fillRect(0, 0, S.W, S.H);
  }
  ctx.globalAlpha *= vi.a;
  ctx.translate(vi.dx, vi.idy); scaleAbout(ctx, vi.ax, vi.ay, vi.s);
  if (v.visual && img.visual) drawFit(ctx, img.visual, cb.x0, cb.y0, cb.x1 - cb.x0, cb.y1 - cb.y0, pts ? 'cover' : 'contain');
  ctx.restore();

  const lr = v.logo && img.logo ? logoRect(fmt, { w: img.logo.naturalWidth, h: img.logo.naturalHeight }) : null;
  if (lr) ctx.drawImage(img.logo, lr.x, lr.y, lr.w, lr.h);

  drawBands(fmt, ctx, t, img);

  const L = S.logo, lines = bannerLines(fmt, v.headline, v.sub, lr ? lr.y + lr.h : L.y + L.h);
  const tf = textFrame(fmt, lines, t), t0 = chipT0(fmt, lines);
  for (const p of tf.pieces) {
    ctx.save(); ctx.globalAlpha *= p.a; ctx.font = fontOf(p.fam, p.size); ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.base + p.dy); ctx.restore();
  }
  for (const c of tf.carets) {
    ctx.save(); ctx.globalAlpha *= c.ghost * .8; ctx.fillStyle = CARET_GHOST; ctx.fillRect(c.x - c.w * 1.6, c.top, c.w * 1.6, c.h); ctx.restore();
    ctx.fillStyle = CARET; ctx.fillRect(c.x, c.top, c.w, c.h);
  }
  for (const l of lines) if (l.chip) drawChip(ctx, l.chip, l.base, l.size, t, t0, th);
}
