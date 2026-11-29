/* Render (canvas) building blocks of the MoMo cover — the same pieces as Cover.tsx, drawn with the 2D context. */
import type { SceneImages } from '../_kit/types';
import { layer, scaleAbout } from '../_kit/canvas';
import { CARD, CARD_FILL, INK, KHUNG, LOGOS, W, H, fontOf, notchD, type Chip, type Row } from './layout';
import { BAND, COVER_REVEAL, bands, cardIn, chipLift, chipStripes, iconMotion, khungIn, logosIn, mvPlacement, patternDx, rowOut, rowReveal, sideHull, sideStripes, type Reveal } from './motion';
import { MOMO, cardTone, type MomoLook } from './look';

const CARD_PATH = new Path2D(notchD(CARD)), KHUNG_PATH = new Path2D(notchD(KHUNG));
type Ctx = CanvasRenderingContext2D;

/** 45° "/" stripes inside (x, y, w, h): (X + Y) mod period ∈ [phase, phase + dark] (X, Y from the box's top-left). */
export function stripes(ctx: Ctx, x: number, y: number, w: number, h: number, s: { period: number; dark: number; phase: number }, color: string) {
  const P = s.period, a = ((s.phase % P) + P) % P;
  ctx.fillStyle = color; ctx.beginPath();
  for (let sx = x + a - Math.ceil(h / P + 1) * P; sx < x + w + h; sx += P) {
    ctx.moveTo(sx, y); ctx.lineTo(sx + s.dark, y); ctx.lineTo(sx + s.dark - h, y + h); ctx.lineTo(sx - h, y + h); ctx.closePath();
  }
  ctx.fill();
}

export function drawBackground(ctx: Ctx, t: number, img: SceneImages, k = 1, look: MomoLook = MOMO) {
  ctx.fillStyle = look.bg; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img.pattern, 917 + patternDx(t) * k, 0);
}

export function drawCard(ctx: Ctx, tl: number, look: MomoLook = MOMO) {
  const { a, s } = cardIn(tl), f = CARD_FILL, gw = f.glow;
  layer(ctx, a, g => {
    scaleAbout(g, (CARD.x0 + CARD.x1) / 2, (CARD.y0 + CARD.y1) / 2, s);
    g.clip(CARD_PATH);
    g.fillStyle = look.card.base; g.fillRect(0, 0, W, H);
    const lin = g.createLinearGradient(0, 0, f.dir[0] * f.len, f.dir[1] * f.len);
    for (const st of f.stops) lin.addColorStop(st.u / f.len, `rgb(${cardTone(look, st.w).join(',')})`);
    g.fillStyle = lin; g.fillRect(0, 0, W, H);
    const rad = g.createRadialGradient(gw.x, gw.y, 0, gw.x, gw.y, gw.r);
    const glow = cardTone(look, gw.w).join(',');
    rad.addColorStop(0, `rgba(${glow},1)`); rad.addColorStop(1, `rgba(${glow},0)`);
    g.fillStyle = rad; g.fillRect(0, 0, W, H);
  });
}

export function drawKhung(ctx: Ctx, tl: number, look: MomoLook = MOMO) {
  const { a, s } = khungIn(tl), k = KHUNG;
  layer(ctx, a, g => {
    scaleAbout(g, (k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2, s);
    const gr = g.createLinearGradient(k.x1, k.y1, k.x0 + (k.x1 - k.x0) * .55, k.y0);
    gr.addColorStop(0, look.khung[0]); gr.addColorStop(.55, look.khung[1]); gr.addColorStop(1, look.khung[2]);
    g.fillStyle = gr; g.fill(KHUNG_PATH);
  });
}

export function drawMainVisual(ctx: Ctx, tl: number, im: HTMLImageElement | undefined) {
  if (!im) return;
  const m = mvPlacement(KHUNG, im.naturalWidth, im.naturalHeight, tl);
  if (m.a <= 0) return;
  layer(ctx, m.a, g => {
    g.clip(KHUNG_PATH);
    g.translate(m.cx, m.cy); g.scale(m.s, m.s);
    g.drawImage(im, -m.w / 2, -m.h / 2, m.w, m.h);
  });
}

export function drawIcon3D(ctx: Ctx, tl: number, im: HTMLImageElement | undefined) {
  if (!im) return;
  const m = iconMotion(tl, im.naturalWidth, im.naturalHeight);
  if (!m.visible) return;
  const sh = m.shadow;
  ctx.save(); ctx.globalAlpha = sh.a;
  ctx.translate(m.cx, sh.cy); ctx.scale(1, .16);
  const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, sh.rx); gr.addColorStop(0, 'rgba(120,0,70,1)'); gr.addColorStop(1, 'rgba(120,0,70,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, sh.rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.globalAlpha = m.a;
  ctx.translate(m.cx, m.foot - m.lift); ctx.rotate(m.rot); ctx.scale(m.sx, m.sy);
  ctx.drawImage(im, -m.w / 2, -m.h, m.w, m.h);
  ctx.restore();
}

/** the service badge in its box beside the logo: as large as fits, left-aligned (any picture's shape) */
export function drawBadge(ctx: Ctx, im: HTMLImageElement, y: number) {
  const k = Math.min(LOGOS.badgeW / im.naturalWidth, LOGOS.badgeH / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
  ctx.drawImage(im, LOGOS.badgeX, y + (LOGOS.badgeH - h) / 2, w, h);
}
export function drawLogos(ctx: Ctx, tl: number, img: SceneImages) {
  const { a, dy } = logosIn(tl);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  if (img.badge) drawBadge(ctx, img.badge, LOGOS.y + dy);   // the badge field (none when empty)
  ctx.drawImage(img.logo, LOGOS.x, LOGOS.y + 3 + dy, LOGOS.logoW, LOGOS.logoH);
  ctx.restore();
}

export function drawBands(ctx: Ctx, tl: number, img: SceneImages, mv: boolean, look: MomoLook = MOMO) {
  const b = bands(tl, mv);
  if (b.a <= 0) return;
  ctx.save(); ctx.globalAlpha = b.a;
  ctx.beginPath(); ctx.rect(b.x, b.y, 54, 947 * b.a); ctx.clip();    // drops in from the top
  if (!b.cells) ctx.drawImage(img.bands, b.x, b.y);
  else for (const { gy, on } of b.cells) on.forEach((solid, i) => {
    const x = b.x + (i & 1) * BAND.cw, y = b.y + gy + (i >> 1) * BAND.ch;
    if (solid) { ctx.fillStyle = look.bandSolid; ctx.fillRect(x, y, BAND.cw, BAND.ch + .5); }
    else ctx.drawImage(img.bands, BAND.cw, 0, BAND.cw, 26, x, y, BAND.cw, BAND.ch + .5);   // texture cell = artwork (27, 0, 27×26)
  });
  ctx.restore();
}

/* ---------- text ---------- */
function chipFace(ctx: Ctx, c: Chip, x: number, y: number, look: MomoLook) {
  const st = chipStripes(c.h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, c.w, c.h, st.radius); ctx.clip();
  ctx.fillStyle = look.chipA; ctx.fillRect(x, y, c.w, c.h);
  stripes(ctx, x, y, c.w, c.h, st, look.chipB);
  ctx.restore();
}

function drawChip(ctx: Ctx, c: Chip, wipe: number, tl: number, canLift: boolean, look: MomoLook) {
  ctx.font = fontOf('D', c.size); ctx.fillStyle = INK;
  ctx.fillText(c.text, c.textX, c.textBase);
  const lift = canLift ? chipLift(tl, wipe, c.h) : null;
  if (lift) {
    const bx = c.x - lift.dx, by = c.top - lift.dy, hull = sideHull(c.w, c.h, lift.dx, lift.dy);
    ctx.save();
    ctx.beginPath(); hull.forEach(([px, py], i) => i ? ctx.lineTo(bx + px, by + py) : ctx.moveTo(bx + px, by + py)); ctx.closePath(); ctx.clip();
    ctx.fillStyle = look.chipB; ctx.fillRect(bx, by, c.w + lift.dx, c.h + lift.dy);
    stripes(ctx, bx, by, c.w + lift.dx, c.h + lift.dy, sideStripes(c.h), look.chipA);
    ctx.restore();
    chipFace(ctx, c, bx, by, look);
    ctx.save(); ctx.beginPath(); ctx.roundRect(bx, by, c.w, c.h, chipStripes(c.h).radius);
    ctx.lineWidth = lift.bw; ctx.strokeStyle = `rgba(255,255,255,${lift.border})`; ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.fillText(c.text, c.textX - lift.dx, c.textBase - lift.dy);
  } else if (wipe > 0) {
    const cut = c.top + c.h * (1 - wipe);
    ctx.save();
    ctx.beginPath(); ctx.rect(c.x - 2, cut, c.w + 4, c.top + c.h - cut + 1); ctx.clip();
    chipFace(ctx, c, c.x, c.top, look);
    ctx.fillStyle = '#fff'; ctx.fillText(c.text, c.textX, c.textBase);
    ctx.restore();
  }
}

/** out: seconds since the block started leaving (undefined = staying) */
export function drawTextRows(ctx: Ctx, rows: Row[], tl: number, reveal: Reveal = COVER_REVEAL, out?: number, look: MomoLook = MOMO) {
  rows.forEach((row, j) => {
    const r = rowReveal(row, tl, reveal, look.flash), o = rowOut(row, j, out);
    if (r.e <= 0 || o.a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= o.a;
    if (r.clip) { ctx.beginPath(); ctx.rect(0, r.clip.top, W, r.clip.h); ctx.clip(); }
    ctx.translate(0, r.dy + o.dy);
    if (row.text) { ctx.font = fontOf(row.fam, row.size); ctx.fillStyle = r.color; ctx.fillText(row.text, row.x, row.base); }
    if (row.chip) drawChip(ctx, row.chip, r.wipe, tl, reveal.lift, look);
    if (row.tail) { ctx.font = fontOf(row.fam, row.size); ctx.fillStyle = r.color; ctx.fillText(row.tail.text, row.tail.x, row.base); }
    ctx.restore();
  });
}
