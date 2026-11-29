/* Canvas port of Scene.tsx (comments name the element / CSS rule of scene.module.css; numbers from shared.ts). */
import type { DrawFn } from '../../scenes/_kit/types';
import { drawFit } from '../../scenes/_kit/canvas';
import { stripes } from '../../scenes/_momo/cover.canvas';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { BG, CREDIT, LOGO, WHITE, W, H, K, WIN, WIN_C, WIN_D, chipStripe, coverRect, inFrame, layout, videoTime } from './shared';

const WIN_PATH = new Path2D(WIN_D);

export const draw: DrawFn<Values> = (ctx, t, img, values, videos) => {
  const v = fromSet(values, SET);
  const f = inFrame(t);
  ctx.save(); ctx.scale(K, K);   // source units → the 1200 px frame (.root transform)
  // .root background, .logo (fading in)
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = f.logo; ctx.drawImage(img.logo, LOGO.x, LOGO.y, LOGO.w, LOGO.h); ctx.globalAlpha = 1;

  const L = layout(v), c = L.chip, cr = f.chipRow, open = c.w * f.chipOpen;
  const text = (s: string, x: number, base: number, font: string, color: string, a: number) => { ctx.globalAlpha = a; ctx.font = font; ctx.fillStyle = color; ctx.fillText(s, x, base); ctx.globalAlpha = 1; };
  if (v.title) text(v.title, L.title.x, L.title.base + f.title.dy, L.title.font, WHITE, f.title.a);   // .txt.title (font size var(--title-size))
  if (v.chip && open > 0) {                                   // .chip box opening from its centre: stripesCss background; .chipText
    const top = c.top + cr.dy, x0 = c.x + (c.w - open) / 2;
    ctx.save(); ctx.globalAlpha = cr.a; ctx.beginPath(); ctx.rect(x0, top, open, c.h); ctx.clip();
    ctx.fillStyle = v.chipColor; ctx.fillRect(c.x, top, c.w, c.h);
    stripes(ctx, c.x, top, c.w, c.h, c.stripes, chipStripe(v.chipColor));
    ctx.font = c.font; ctx.fillStyle = WHITE; ctx.fillText(v.chip, c.textX, c.base + cr.dy);   // .chipText, clipped by the box
    ctx.restore();
  }
  for (const w of L.credit.words) text(w.text, w.x, L.credit.base + f.credit.dy, L.credit.font, CREDIT.color, f.credit.a);   // .credit: one span per word

  // .win: notched clip (WIN_D), scaling / fading in about its centre; <Clip> (.clip) seeked to the scene time, else .still
  ctx.save();
  ctx.globalAlpha = f.win.a;
  ctx.translate(WIN_C.x, WIN_C.y); ctx.scale(f.win.s, f.win.s); ctx.translate(-WIN_C.x, -WIN_C.y);
  ctx.clip(WIN_PATH);
  const vid = v.video ? videos.video : undefined;
  if (vid) {
    const vt = videoTime(t, vid.duration);
    if (Math.abs(vid.currentTime - vt) > 1e-3 && !vid.seeking) vid.currentTime = vt;
    if (vid.videoWidth) { const r = coverRect(vid.videoWidth, vid.videoHeight); ctx.drawImage(vid, r.x, r.y, r.w, r.h); }
  } else if (!v.video && v.still && img.still) drawFit(ctx, img.still, WIN.x, WIN.y, WIN.w, WIN.h, 'cover');
  ctx.restore();
  ctx.restore();
};
