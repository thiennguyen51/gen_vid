/* Render version of Scene.tsx — same pieces, same order (_momo/cover.canvas.ts). */
import type { DrawFn } from '../_kit/types';
import { TEXT_MV, coverRows } from '../_momo/layout';
import { drawBackground, drawBands, drawKhung, drawLogos, drawMainVisual, drawTextRows } from '../_momo/cover.canvas';
import type { Values } from './config';

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  drawBackground(ctx, t, img);
  drawKhung(ctx, t);
  drawMainVisual(ctx, t, v.mv ? img.mv : undefined);
  drawTextRows(ctx, coverRows(TEXT_MV, v.chip, v.title, v.sub), t);
  drawLogos(ctx, t, img);
  drawBands(ctx, t, img, true);
};
