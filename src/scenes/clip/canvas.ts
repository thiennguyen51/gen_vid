/* Render (canvas) version of Scene.tsx. The canvas seeks its own <video>; CanvasStage / exportClip draw again once
   the seek has landed. Backdrop: the frame drawn small then scaled up (a cheap blur), darkened. */
import type { DrawFn } from '../_kit/types';
import type { Values } from './config';
import { BACK, fitBox, videoTime, type Frame } from './shared';

let small: HTMLCanvasElement | null = null;

export const makeDraw = (fr: Frame): DrawFn<Values> => (ctx, t, img, v, videos) => {
  const { W, H } = fr;
  ctx.fillStyle = v.bg; ctx.fillRect(0, 0, W, H);
  if (!v.video) {
    if (img.placeholder) ctx.drawImage(img.placeholder, 0, 0, W, H);
    return;
  }
  const vid = videos.video;
  if (!vid || !vid.videoWidth) return;
  const time = videoTime(v, t);
  if (Math.abs(vid.currentTime - time) > 1e-3 && !vid.seeking) vid.currentTime = time;

  // backdrop: cover, blurred (down to 1/24 then up, smoothed) and dimmed
  small ??= document.createElement('canvas');
  const sw = Math.ceil(W / 24), sh = Math.ceil(H / 24);
  small.width = sw; small.height = sh;
  const g = small.getContext('2d')!, k = Math.max(W / vid.videoWidth, H / vid.videoHeight) * BACK.scale;
  const cw = vid.videoWidth * k, ch = vid.videoHeight * k;
  g.drawImage(vid, (W - cw) / 2 / 24, (H - ch) / 2 / 24, cw / 24, ch / 24);
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.filter = `blur(${BACK.blur / 6}px)`;
  ctx.drawImage(small, -W * .02, -H * .02, W * 1.04, H * 1.04);
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(0,0,0,${BACK.dim})`; ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const f = fitBox(vid.videoWidth, vid.videoHeight, fr);
  ctx.drawImage(vid, f.x, f.y, f.w, f.h);
};
