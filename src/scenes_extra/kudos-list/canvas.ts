/* Render version of Scene.tsx + scene.module.css — backdrop, card (clip) + names, confetti, text, bands, footer.
   Same pieces, same numbers (comments name the CSS rule). */
import type { DrawFn, SceneImages } from '../../scenes/_kit/types';
import { bandPattern } from '../../scenes/_momo/motion';
import { stripes } from '../../scenes/_momo/cover.canvas';
import { BANDS, CHIP_STRIPES, FOOTER, H, NAMES, PLATE, W, bandTick, cardPts, chipOpen, confetti, fontOf,
  listFrame, nameDx, roundPath, rowRise, userText, kudosLook, linesIn, type KudosLook, type Chip, type Item, type Pt, type TLine  } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';

type Ctx = CanvasRenderingContext2D;
const paths = new Map<string, Path2D>();
const pathOf = (d: string) => {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    if (paths.size > 300) paths.clear();
    paths.set(d, p);
  }
  return p;
};

/** Backdrop: background + plate */
function drawBackdrop(ctx: Ctx, img: SceneImages, look: KudosLook) {
  ctx.fillStyle = look.bg; ctx.fillRect(0, 0, W, H);                         // .bg
  ctx.drawImage(img.plate, PLATE.x, PLATE.y, PLATE.w, PLATE.h);          // .plate
}
/** .footer: the footer input, object-fit: contain, object-position: left center */
function drawFooter(ctx: Ctx, img: SceneImages) {
  const im = img.footer; if (!im) return;
  const k = Math.min(FOOTER.w / im.width, FOOTER.h / im.height), w = im.width * k, h = im.height * k;
  ctx.drawImage(im, FOOTER.x, FOOTER.y + (FOOTER.h - h) / 2, w, h);
}

/** Bands: .bands at (BANDS.x, BANDS.y), .cell 27 × 26.875 per cell, .solid / .tex (texture stretched to the cell) */
function drawBands(ctx: Ctx, t: number, img: SceneImages, look: KudosLook) {
  const on = bandPattern(bandTick(t), 0), B = BANDS;
  for (const gy of B.groups) on.forEach((solid, i) => {
    const x = B.x + (i & 1) * B.cw, y = B.y + gy + (i >> 1) * B.ch;
    if (solid) { ctx.fillStyle = look.solid; ctx.fillRect(x, y, B.cw, B.ch + .5); }
    else ctx.drawImage(img.bandTex, x, y, B.cw, B.ch + .5);
  });
}

/** ChipView: .chip (radius 5, overflow hidden) opening from the centre, .stripes anchored to the whole chip, .chipText (#fff)
    at the box's left + padding */
function drawChip(ctx: Ctx, c: Chip, base: number, dy: number, open: number, look: KudosLook) {
  if (open <= 0) return;
  const w = c.w * open, left = c.x + (c.w - w) / 2, top = c.top + dy;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(left, top, w, c.h, CHIP_STRIPES.radius); ctx.clip();
  ctx.fillStyle = look.chipA; ctx.fillRect(left, top, w, c.h);
  stripes(ctx, c.x, top, c.w, c.h, { period: CHIP_STRIPES.period, dark: CHIP_STRIPES.dark, phase: c.phase }, look.chipB);
  ctx.font = fontOf('D', c.size); ctx.fillStyle = '#fff';
  ctx.fillText(c.text, left + c.textX - c.x, base + dy);
  ctx.restore();
}

/** TextColumn: .text + .display / .sans, size and colour of the row (fillText draws on the baseline: no line box needed) */
function drawText(ctx: Ctx, lines: TLine[], t: number, look: KudosLook) {
  for (const l of lines) {
    const dy = rowRise(t, l.i);
    if (dy === null) continue;
    ctx.font = fontOf(l.fam, l.size); ctx.fillStyle = l.color;
    for (const r of l.runs) ctx.fillText(r.text, r.x, l.base + dy);
    for (const c of l.chips) drawChip(ctx, c, l.base, dy, chipOpen(t, l.i), look);
  }
}

/** CardShape: .card — fill var(--card) + clip-path for its content (fn draws inside the clip) */
function drawCard(ctx: Ctx, pts: Pt[], color: string, fn?: () => void) {
  const d = roundPath(pts);
  if (!d) return;
  ctx.save();
  ctx.clip(pathOf(d));
  ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
  fn?.();
  ctx.restore();
}

/** a page of names: text x, items, its start s0 and page-out time (null: stays) */
type NamePage = { x: number; items: Item[]; s0: number; out: number | null };
/** Names: .bullet (Ø15), .name (700 40px), .user (400 40px), all in var(--name) */
function drawNames(ctx: Ctx, t: number, page: NamePage, color: string, dx0 = 0) {
  const { x, items, s0, out } = page, N = NAMES;
  ctx.fillStyle = color;
  items.forEach((it, j) => {
    const dx = nameDx(t, s0, j, out);
    if (dx === null) return;
    const tx = x + dx + dx0;
    ctx.beginPath(); ctx.arc(tx + N.bulletDx, it.base - N.bulletUp, N.bulletR, 0, Math.PI * 2); ctx.fill();
    ctx.font = fontOf('S', N.size, 700); ctx.fillText(it.name, tx, it.base);
    if (it.user) { ctx.font = fontOf('S', N.size); ctx.fillText(userText(it), tx, it.base + N.userDy); }
  });
}

/** Confetti: .piece (#DA3A9C) rectangles rotated, flipped (scaleY), faded */
function drawConfetti(ctx: Ctx, t: number, starts: number[], color: string) {
  ctx.fillStyle = color;
  for (const s of starts) {
    if (t <= s) continue;
    for (const p of confetti(t, s)) {
      ctx.save();
      ctx.globalAlpha = p.a; ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, p.sy);
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
  }
}

export const draw: DrawFn<Values> = (ctx, t, img, values) => {
  const v = fromSet(values, SET);
  const f = listFrame(v, t);
  drawBackdrop(ctx, img, kudosLook(v.theme));
  drawCard(ctx, cardPts(f.card.D, f.card.dy, f.card.k), v.cardColor, () => {
    for (const pg of f.pages) if (pg.on) drawNames(ctx, t, pg, v.nameColor, f.card.dx0);
  });
  drawConfetti(ctx, t, f.P.bursts, kudosLook(v.theme).confetti);
  drawText(ctx, linesIn(f.lines, kudosLook(v.theme)), t, kudosLook(v.theme));
  drawBands(ctx, t, img, kudosLook(v.theme));
  drawFooter(ctx, img);
};
