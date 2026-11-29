/* Render version of Scene.tsx + scene.module.css — same order: backdrop, illustration (object-fit: contain), text, bands, footer.
   Same pieces, same numbers (comments name the CSS rule). */
import type { DrawFn, SceneImages } from '../../scenes/_kit/types';
import { drawFit } from '../../scenes/_kit/canvas';
import { bandPattern } from '../../scenes/_momo/motion';
import { stripes } from '../../scenes/_momo/cover.canvas';
import { BANDS, CHIP_STRIPES, FOOTER, H, ILLU, PLATE, STAT_HEAD, W, bandTick, chipOpen, fontOf, illuRise, rowRise,
  textLines, kudosLook, linesIn, type KudosLook, type Chip, type TLine  } from './shared';
import type { Values } from './config';

type Ctx = CanvasRenderingContext2D;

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

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const lines = textLines([[STAT_HEAD, v.headline]]), dy = illuRise(t);
  drawBackdrop(ctx, img, kudosLook(v.theme));
  // .illu — top = ILLU.y + rise
  if (v.illu && img.illu && dy !== null) drawFit(ctx, img.illu, ILLU.x, ILLU.y + dy, ILLU.w, ILLU.h, 'contain');
  drawText(ctx, linesIn(lines, kudosLook(v.theme)), t, kudosLook(v.theme));
  drawBands(ctx, t, img, kudosLook(v.theme));
  drawFooter(ctx, img);
};
