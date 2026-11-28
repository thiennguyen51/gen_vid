/* Canvas port of Scene.tsx (comments name the element / CSS rule of scene.module.css; numbers from shared.ts). */
import type { DrawFn } from '../../scenes/_kit/types';
import { drawFit } from '../../scenes/_kit/canvas';
import { stripes } from '../../scenes/_momo/cover.canvas';
import type { Values } from './config';
import { BG, CREDIT, LOGO, WHITE, W, H, WIN, WIN_D, chipStripe, coverRect, layout, videoTime } from './shared';

const WIN_PATH = new Path2D(WIN_D);

export const draw: DrawFn<Values> = (ctx, t, img, v, videos) => {
  // .root background, .logo
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img.logo, LOGO.x, LOGO.y, LOGO.w, LOGO.h);

  const L = layout(v), c = L.chip;
  const text = (s: string, x: number, base: number, font: string, color: string) => { ctx.font = font; ctx.fillStyle = color; ctx.fillText(s, x, base); };
  if (v.title) text(v.title, L.title.x, L.title.base, L.title.font, WHITE);   // .txt.title (font size var(--title-size))
  if (v.chip) {                                               // .chip box: stripesCss background; .chipText
    ctx.fillStyle = v.chipColor; ctx.fillRect(c.x, c.top, c.w, c.h);
    ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.top, c.w, c.h); ctx.clip();
    stripes(ctx, c.x, c.top, c.w, c.h, c.stripes, chipStripe(v.chipColor));
    ctx.restore();
    text(v.chip, c.textX, c.base, c.font, WHITE);
  }
  for (const w of L.credit.words) text(w.text, w.x, L.credit.base, L.credit.font, CREDIT.color);   // .credit: one span per word

  // .win: notched clip (WIN_D); <Clip> (.clip) seeked to the scene time, else .still (object-fit: cover)
  ctx.save();
  ctx.clip(WIN_PATH);
  const vid = v.video ? videos.video : undefined;
  if (vid) {
    const vt = videoTime(t, vid.duration);
    if (Math.abs(vid.currentTime - vt) > 1e-3 && !vid.seeking) vid.currentTime = vt;
    if (vid.videoWidth) { const r = coverRect(vid.videoWidth, vid.videoHeight); ctx.drawImage(vid, r.x, r.y, r.w, r.h); }
  } else if (!v.video && v.still && img.still) drawFit(ctx, img.still, WIN.x, WIN.y, WIN.w, WIN.h, 'cover');
  ctx.restore();
};
