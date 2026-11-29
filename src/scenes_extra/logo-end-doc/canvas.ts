/* Canvas port of Scene.tsx (same layers; comments name the rule in scene.module.css). */
import type { DrawFn } from '../../scenes/_kit/types';
import { drawFit, scaleAbout } from '../../scenes/_kit/canvas';
import { palette } from '../../scenes/_banner/layout';
import { W, H, ZOOM_C, endAt, lockup } from './shared';
import type { Values } from './config';

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const e = endAt(t), b = v.badge && img.badge ? img.badge : null;
  const color = palette(v.theme).wave;
  ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);                                    // .root: background --color
  if (v.bg && img.bg) drawFit(ctx, img.bg, 0, 0, W, H, 'cover');                       // .shot: object-fit cover
  ctx.save(); ctx.globalAlpha = e.overlay; ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); ctx.restore();   // .overlay
  if (e.alpha <= 0) return;
  // .lockup: opacity, filter blur, scale about transform-origin (540, 960) — logo and badge never overlap, so per-image
  // alpha; .logo / .badge boxes from lockup()
  const L = lockup(b ? { w: b.naturalWidth, h: b.naturalHeight } : null);
  ctx.save();
  scaleAbout(ctx, ZOOM_C.x, ZOOM_C.y, e.s);
  ctx.globalAlpha = e.alpha;
  if (e.blur > 0) ctx.filter = `blur(${e.blur * e.s}px)`;
  ctx.drawImage(img.wordmark, L.logo.x, L.logo.y, L.logo.w, L.logo.h);
  if (b && L.badge) ctx.drawImage(b, L.badge.x, L.badge.y, L.badge.w, L.badge.h);
  ctx.restore();
};
