/* Canvas port of Scene.tsx (comments name the element / CSS rule of scene.module.css; numbers from shared.ts). */
import type { DrawFn } from '../_kit/types';
import { drawFit } from '../_kit/canvas';
import type { Values } from './config';
import { FPS, INK, LOGO, PLATE, RED, TAG, TAG_TEXT, WIN, captionAt, coverRect, durationOf, layCaption, parseCaptions, polyD, setFont, videoTime } from './shared';

const rect = (ctx: CanvasRenderingContext2D, im: CanvasImageSource, r: { x: number; y: number; w: number; h: number }) => ctx.drawImage(im, r.x, r.y, r.w, r.h);

export const draw: DrawFn<Values> = (ctx, t, img, v, videos) => {
  // .root / .win
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.beginPath(); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.clip();
  const vid = v.video ? videos.video : undefined;
  if (vid) {                                                  // <Clip> (.clip): seek to the scene time, object-fit: cover
    const vt = videoTime(t, vid.duration);
    if (Math.abs(vid.currentTime - vt) > 1e-3 && !vid.seeking) vid.currentTime = vt;
    if (vid.videoWidth) { const r = coverRect(vid.videoWidth, vid.videoHeight); ctx.drawImage(vid, r.x, r.y, r.w, r.h); }
  } else if (!v.video && v.media && img.media) drawFit(ctx, img.media, WIN.x, WIN.y, WIN.w, WIN.h, 'cover');   // .media
  ctx.restore();

  // tag <svg> (.full): .tag blocks + the bar fading in along x (.fade0 → .fade1)
  ctx.fillStyle = RED;
  ctx.fill(new Path2D(polyD(TAG.left)));
  ctx.fill(new Path2D(polyD(TAG.news)));
  const g = ctx.createLinearGradient(TAG.fade[0], 0, TAG.fade[1], 0);
  g.addColorStop(0, 'rgba(198,32,41,0)'); g.addColorStop(1, RED);
  ctx.fillStyle = g; ctx.fill(new Path2D(polyD(TAG.strip)));
  rect(ctx, img.tagText, TAG_TEXT);   // .tagText
  rect(ctx, img.logo, LOGO);          // .logo
  rect(ctx, img.plate, PLATE);        // .plate

  // caption pieces (.txt + .body / .head, .hl): baseline-placed, .head scaleX from the piece's left edge
  const cap = captionAt(parseCaptions(v.captions), Math.min(t, durationOf(v.captions) - 1 / FPS));   // last frame: last caption
  if (!cap) return;
  const { style, pieces } = layCaption(cap);
  setFont(ctx, style); ctx.textBaseline = 'alphabetic';                     // .body / .head font + letter-spacing
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.base); ctx.scale(style.sx, 1);
    ctx.fillStyle = p.hl ? RED : INK;                                       // .hl / .txt colour
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }
};
