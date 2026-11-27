/* Render version of Scene.tsx — same pieces, same order (_momo/cover.canvas.ts). */
import type { DrawFn } from '../_kit/types';
import { TEXT_ICON, coverRows } from '../_momo/layout';
import { drawBackground, drawBands, drawCard, drawIcon3D, drawLogos, drawTextRows } from '../_momo/cover.canvas';
import type { Values } from './config';

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  drawBackground(ctx, t, img);
  drawCard(ctx, t);
  drawIcon3D(ctx, t, v.icon ? img.icon : undefined);
  drawTextRows(ctx, coverRows(TEXT_ICON, v.chip, v.title, v.sub), t);
  drawLogos(ctx, t, img);
  drawBands(ctx, t, img, false);
};
