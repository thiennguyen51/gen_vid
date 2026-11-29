/* Canvas port of Scene.tsx (same order; comments name the element / CSS rule of scene.module.css; numbers from shared.ts). */
import type { DrawFn } from '../../scenes/_kit/types';
import { drawFit, scaleAbout } from '../../scenes/_kit/canvas';
import { fontOf } from '../../scenes/_momo/layout';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { BANDS, BG, CARD_FILL, GAME_LOGO, INTRO, KV, LOGO, STRIPE, STRIPES_D, STRIPE_FADE, TEXT, W, H, bandCells, cardD, cardIn, headLines, headSize, lineIn, textColor } from './shared';

const STRIPES = new Path2D(STRIPES_D);
const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join(',');

export const draw: DrawFn<Values> = (ctx, t, img, values) => {
  const v = fromSet(values, SET);
  // .root background
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

  // <svg> stripes (.layer) + linearGradient (.fade stop colour, STRIPE_FADE offsets / opacities)
  const x0 = STRIPE_FADE[0][0], x1 = STRIPE_FADE[STRIPE_FADE.length - 1][0], g = ctx.createLinearGradient(x0, 0, x1, 0);
  for (const [x, a] of STRIPE_FADE) g.addColorStop((x - x0) / (x1 - x0), `rgba(${rgb(STRIPE.color)},${a})`);
  ctx.fillStyle = g; ctx.fill(STRIPES);

  // .card: clip-path, background; .kv (object-fit: cover) scaled about its transform-origin (INTRO.ax / ay)
  const c = cardIn(t);
  ctx.save();
  ctx.clip(new Path2D(cardD(c.L)));
  ctx.fillStyle = CARD_FILL; ctx.fillRect(0, 0, W, H);
  if (v.kv && img.kv) { scaleAbout(ctx, INTRO.ax, INTRO.ay, c.s); drawFit(ctx, img.kv, KV.x, KV.y, KV.w, KV.h, 'cover'); }
  ctx.restore();

  // .gameLogo (object-fit: contain), .logo
  if (v.gameLogo && img.gameLogo) drawFit(ctx, img.gameLogo, GAME_LOGO.x, GAME_LOGO.y, GAME_LOGO.w, GAME_LOGO.h, 'contain');
  ctx.drawImage(img.logo, LOGO.x, LOGO.y, LOGO.w, LOGO.h);

  // .line spans (font size var(--size) = headSize): alphabetic baseline at base0 + i·lh (+ rise)
  const lines = headLines(v.headline), size = headSize(lines), lh = TEXT.lh * size / TEXT.size;
  ctx.font = fontOf('D', size); ctx.fillStyle = textColor(t, v.blink);
  lines.forEach((l, i) => {
    const f = lineIn(i, t);
    if (f.a <= 0) return;
    ctx.save(); ctx.globalAlpha = f.a; ctx.fillText(l, TEXT.x, TEXT.base0 + i * lh + f.dy); ctx.restore();
  });

  // bands: .cell divs drawn 0.5 px larger, .solid fill or .tex (band cell texture stretched to the cell)
  for (const b of bandCells(t)) {
    if (b.solid) { ctx.fillStyle = BANDS.solid; ctx.fillRect(b.x, b.y, b.w + .5, b.h + .5); }
    else ctx.drawImage(img.bandCell, b.x, b.y, b.w + .5, b.h + .5);
  }
};
