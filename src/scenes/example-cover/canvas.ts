/* Canvas port of Scene.tsx + scene.module.css. Numbers mirror the CSS 1:1 (comments name the CSS rule). */
import type { DrawFn } from '../_kit/types';
import type { Values } from './config';
import { EASE, lerp, mix, ph } from '../_kit/anim';
import { backdropBlur, baselineIn, font, layer, outerShadow, scaleAbout } from '../_kit/canvas';
import { blobs } from './shared';

const W = 1920, H = 1080, INK = '#1B1B1F';
const out = (t: number, delay: number, dur: number) => EASE.out.fn(ph(t, delay, dur));   // animation: <dur> var(--e-out) <delay> both

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  // .root
  ctx.fillStyle = '#FDEFF4'; ctx.fillRect(0, 0, W, H);

  // .blob — filter: blur(80px)
  for (const b of blobs(t)) {
    ctx.save(); ctx.filter = 'blur(80px)'; ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // .card — @keyframes cardIn (opacity + scale about the centre), whole element faded as one layer
  const c = out(t, 0, .6), main = ctx.canvas;
  layer(ctx, c, g => {
    scaleAbout(g, 67 + 1785 / 2, 67 + 945 / 2, lerp(.97, 1, c));
    const box = () => g.roundRect(67, 67, 1785, 945, 48);
    outerShadow(g, box, 'rgba(165,0,100,.18)', 80, 0, 30);             // box-shadow: 0 30px 80px
    backdropBlur(g, box, 40, main);                                     // backdrop-filter: blur(40px)
    g.beginPath(); box(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
    g.beginPath(); g.roundRect(68, 68, 1783, 943, 47);                  // border: 2px (stroked on its centre line)
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke();
  });

  // .line — overflow:hidden mask, .in rises translateY(100% → 0)
  const line = (top: number, delay: number, body: (y: number) => void) => {
    const e = out(t, delay, .6);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, top, W, 132); ctx.clip();
    ctx.translate(0, (1 - e) * 132);
    ctx.font = font('D', 105);
    body(top);
    ctx.restore();
  };
  // line 1: .chip (padding 0 24px, ::before inset 8px 0, radius 12, wipe from the bottom; text colour to white)
  // (an empty inline-block has no line box in CSS, so an empty chip draws nothing)
  if (v.chip) line(200, .3, top => {
    const label = v.chip, w = ctx.measureText(label).width + 48, e = out(t, .75, .45);
    if (e > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(160, top + 8 + (1 - e) * 116, w, 116 * e); ctx.clip();    // clip-path: inset(<100%→0> 0 0 0)
      ctx.beginPath(); ctx.roundRect(160, top + 8, w, 116, 12); ctx.fillStyle = '#F95396'; ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = mix(INK, '#FFFFFF', e);
    ctx.fillText(label, 160 + 24, baselineIn(ctx, top, 132));
  });
  line(332, .4, top => { ctx.fillStyle = INK; ctx.fillText(v.title, 160, baselineIn(ctx, top, 132)); });

  // .sub — margin-top 24, 74px/96px Sans, @keyframes fadeUp
  const s = out(t, 1, .6);
  if (s > 0) {
    ctx.save(); ctx.globalAlpha = s; ctx.font = font('S', 74); ctx.fillStyle = INK;
    ctx.fillText(v.sub, 160, baselineIn(ctx, 200 + 264 + 24 + (1 - s) * 40, 96));
    ctx.restore();
  }

  // .logo (fixed asset) — @keyframes fade
  const l = out(t, 1.2, .5);
  if (l > 0) { ctx.save(); ctx.globalAlpha = l; ctx.drawImage(img.logo, 120, 880, 101, 93); ctx.restore(); }
};
