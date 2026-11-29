/* Render version of Scene.tsx — same pieces, same order. */
import { imageKey, type DrawFn } from '../_kit/types';
import { drawBackground, drawLogos, drawTextRows } from '../_momo/cover.canvas';
import { STEP_REVEAL } from '../_momo/motion';
import { drawStepCard } from '../_momo/step.canvas';
import { drawMultiPhone } from '../_momo/multi.canvas';
import { drawVideoPhone } from '../_momo/video.canvas';
import { HEAD_SWAP } from '../_momo/multi.layout';
import { patternBack, phoneOut } from '../_momo/step.layout';
import type { Values } from './config';
import { momoLook } from '../_momo/look';
import { bodyOf, shotsOf, shotsPlanOf, sourceOf, textOf, videoPlanOf } from './shared';

const SWAP_IN = { delay: 0, stagger: .09, lift: false };

export const draw: DrawFn<Values> = (ctx, t, img, v, videos) => {
  const S = sourceOf(v), T = textOf(v), vid = videos.video;
  const ims = S.items.map((_, i) => img[imageKey('screens', i)]);
  const vp = videoPlanOf(S, T, vid ? { w: vid.videoWidth || 1206, h: vid.videoHeight || 2622 } : null);
  const shots = shotsOf(S, i => ims[i] ? { w: ims[i].naturalWidth, h: ims[i].naturalHeight } : null), sp = shotsPlanOf(T, shots);
  const swap = (vp ?? sp)?.swap ?? null;
  const out = t - bodyOf(v), leave = phoneOut(out), look = momoLook(v.theme);   // leaving: back to the first frame
  drawBackground(ctx, t, img, patternBack(out), look);
  drawStepCard(ctx, img, 1, 1, look);
  if (vid && vp) drawVideoPhone(ctx, vid, S.subs, vp, t, leave, look);
  else if (shots && sp) drawMultiPhone(ctx, ims, shots, sp, t, leave, look);
  if (swap == null || t < swap) drawTextRows(ctx, T.rows, t, STEP_REVEAL, out, look);
  else {
    drawTextRows(ctx, T.label, t, STEP_REVEAL, out, look);
    drawTextRows(ctx, T.head, t, STEP_REVEAL, t - swap, look);
    drawTextRows(ctx, T.second!, t - swap - HEAD_SWAP, SWAP_IN, out, look);
  }
  drawLogos(ctx, 9, img);
};
