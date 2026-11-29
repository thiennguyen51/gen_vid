/* Render version of Scene.tsx — same pieces, same order (_momo/cover.canvas.ts). */
import type { DrawFn } from '../_kit/types';
import { TEXT_ICON, coverRows } from '../_momo/layout';
import { drawBackground, drawBands, drawCard, drawIcon3D, drawLogos, drawTextRows } from '../_momo/cover.canvas';
import type { Values } from './config';
import { momoLook } from '../_momo/look';

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const look = momoLook(v.theme);
  drawBackground(ctx, t, img, 1, look);
  drawCard(ctx, t, look);
  drawIcon3D(ctx, t, v.icon ? img.icon : undefined);
  drawTextRows(ctx, coverRows(TEXT_ICON, v.chip, v.title, v.sub), t, undefined, undefined, look);
  drawLogos(ctx, t, img);
  drawBands(ctx, t, img, false, look);
};
