/* Render version of Scene.tsx — same layers, numbers from shared.ts; comments name the rule of scene.module.css
   each step mirrors. */
import type { DrawFn } from '../../scenes/_kit/types';
import { layer, outerShadow } from '../../scenes/_kit/canvas';
import { ST, bgZoom, clipTime, fontOf, groupZoom, stackFrame, type Fam, type Placed, type StackCard, type Zoom } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { drawDim } from '../../scenes/_kit/dim';

type Ctx = CanvasRenderingContext2D;

/* Canvas twin of Footage (Scene.tsx; .footage / .media in scene.module.css): object-fit: cover in W×H, scale(s) about
   (cx, cy); a clip is seeked to its time first (the stage draws again when the seek lands). */
/** same fields as the Footage props, with the loaded image / clip in place of their URLs */
type FootageSpec = { img: HTMLImageElement | undefined; video: HTMLVideoElement | undefined; t: number; t0?: number; W: number; H: number; z: Zoom };
function drawFootage(ctx: Ctx, { img, video, t, t0 = 0, W, H, z }: FootageSpec) {
  let src: CanvasImageSource | undefined, sw = 0, sh = 0;
  if (video) {
    const vt = clipTime(video, t, t0);
    if (Math.abs(video.currentTime - vt) > 1e-3 && !video.seeking) video.currentTime = vt;
    src = video; sw = video.videoWidth; sh = video.videoHeight;
  } else if (img) { src = img; sw = img.naturalWidth; sh = img.naturalHeight; }
  if (!src || !sw || !sh) return;
  const k = Math.max(W / sw, H / sh), dw = sw * k, dh = sh * k;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();                       // .footage: overflow: hidden
  ctx.translate(z.cx, z.cy); ctx.scale(z.s, z.s); ctx.translate(-z.cx, -z.cy); // transform-origin cx cy; scale(s)
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);                  // .media: object-fit: cover
  ctx.restore();
}

/* Canvas twin of RunsView (Scene.tsx; .run / .sans / .display in scene.module.css). */
function drawRuns(ctx: CanvasRenderingContext2D, runs: Placed[], base: number, fam: Fam, ink: string, accent?: (mark: number) => string) {
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  for (const r of runs) {
    ctx.font = fontOf(fam, r.size, r.weight);
    ctx.fillStyle = r.mark && accent ? accent(r.mark) : ink;
    ctx.fillText(r.text, r.x, base);
  }
}

const C = ST.card, I = ST.icon, SH = ST.shadow;

function drawCard(g: Ctx, c: StackCard, icon: HTMLImageElement | undefined, v: Values, above?: StackCard) {
  const path = () => g.roundRect(c.x, c.y, C.w, C.h, C.r);
  g.save();
  g.beginPath(); path(); g.clip();                                          // .card: overflow: hidden + border-radius
  const gr = g.createLinearGradient(0, c.y, 0, c.y + C.h);                   // .fill0 / .fill1 / .fill2 (180deg)
  for (const [p, a] of c.fill) gr.addColorStop(p, `rgba(255,255,255,${a})`);
  g.fillStyle = gr; g.fillRect(c.x, c.y, C.w, C.h);
  if (above) outerShadow(g, () => g.roundRect(above.x, above.y, C.w, C.h, C.r), SH.color, SH.blur, 0, SH.oy);   // .shadow: box-shadow of the card above
  if (icon) g.drawImage(icon, c.x + I.dx, c.y + I.dy, I.size, I.size);     // .icon
  for (const l of c.lines) drawRuns(g, l.runs, l.base, 'S', ST.text.color, k => k === 2 && c.blink ? v.flash : v.money);   // .card --text; --money / --flash
  g.restore();
  g.beginPath(); g.roundRect(c.x + ST.borderW / 2, c.y + ST.borderW / 2, C.w - ST.borderW, C.h - ST.borderW, C.r - ST.borderW / 2);
  g.lineWidth = ST.borderW; g.strokeStyle = ST.border; g.stroke();          // .border (box-sizing: border-box)
}

export const draw: DrawFn<Values> = (ctx, t, img, values, videos) => {
  const v = fromSet(values, SET);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, ST.W, ST.H);                   // .root
  drawFootage(ctx, { img: img.bg, video: v.bgVideo ? videos.bgVideo : undefined, t, W: ST.W, H: ST.H, z: bgZoom(t) });
  drawDim(ctx, v.dim, ST.W, ST.H);
  const cards = stackFrame(v.messages, t), z = groupZoom(t);
  ctx.save();
  ctx.translate(z.cx, z.cy); ctx.scale(z.s, z.s); ctx.translate(-z.cx, -z.cy);  // .group: transform-origin + scale
  cards.forEach((c, k) => layer(ctx, c.a, g => drawCard(g, c, img.icon, v, cards[k + 1])));   // .layer: opacity
  ctx.restore();
};
