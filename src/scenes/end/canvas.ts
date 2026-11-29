/* Render version of Scene.tsx. */
import type { DrawFn } from '../_kit/types';
import { LOGOS } from '../_momo/layout';
import { drawBackground } from '../_momo/cover.canvas';
import { drawStepCard } from '../_momo/step.canvas';
import { outroAt } from '../_momo/outro';
import { momoLook } from '../_momo/look';
import type { Values } from './config';

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const o = outroAt(t), L = o.logo, im = img.logo, iw = im.naturalWidth, ih = im.naturalHeight, look = momoLook(v.theme);
  drawBackground(ctx, t, img, 1, look);
  drawStepCard(ctx, img, o.card.a, o.card.s, look);
  if (o.badge > 0) { ctx.save(); ctx.globalAlpha = o.badge; ctx.drawImage(img.badge, LOGOS.badgeX, LOGOS.y, LOGOS.badgeW, LOGOS.badgeH); ctx.restore(); }
  ctx.save(); ctx.globalAlpha = L.a;
  ctx.drawImage(im, 0, 0, iw, ih / 2, L.x, L.y + L.top, L.w, L.h / 2);
  ctx.drawImage(im, 0, ih / 2, iw, ih / 2, L.x, L.y + L.h / 2 + L.bot, L.w, L.h / 2);
  ctx.restore();
};
