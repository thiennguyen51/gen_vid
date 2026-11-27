/* Render version: the shared banner drawing (_banner/banner.canvas.ts) in the doc frame. */
import type { DrawFn } from '../_kit/types';
import { drawBanner } from '../_banner/banner.canvas';
import type { Values } from './config';

export const draw: DrawFn<Values> = (ctx, t, img, v) => drawBanner('doc', ctx, t, img, v);
