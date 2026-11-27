/* Render version of Scene.tsx. */
import type { DrawFn } from '../_kit/types';
import { drawBackdrop, drawBands } from '../_banner/banner.canvas';
import { logoRect } from '../_banner/Banner';
import { themeOf } from '../_banner/layout';
import { endDocAt } from './shared';
import type { Values } from './config';

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const o = endDocAt(t), L = o.logo, im = img.momo, iw = im.naturalWidth, ih = im.naturalHeight;
  drawBackdrop('doc', ctx, themeOf(v.theme));
  drawBands('doc', ctx, t, img);
  const lr = v.logo && img.logo ? logoRect('doc', { w: img.logo.naturalWidth, h: img.logo.naturalHeight }) : null;
  if (lr && o.service > 0) { ctx.save(); ctx.globalAlpha = o.service; ctx.drawImage(img.logo, lr.x, lr.y, lr.w, lr.h); ctx.restore(); }
  ctx.save(); ctx.globalAlpha = L.a;
  ctx.drawImage(im, 0, 0, iw, ih / 2, L.x, L.y + L.top, L.w, L.h / 2);
  ctx.drawImage(im, 0, ih / 2, iw, ih / 2, L.x, L.y + L.h / 2 + L.bot, L.w, L.h / 2);
  ctx.restore();
};
