/* Render version: the shared banner drawing (_banner/banner.canvas.ts) in the finhub frame. */
import type { DrawFn } from '../_kit/types';
import { drawBanner } from '../_banner/banner.canvas';
import type { Values } from './config';

export const draw: DrawFn<Values> = (ctx, t, img, v) => drawBanner('finhub', ctx, t, img, v);
