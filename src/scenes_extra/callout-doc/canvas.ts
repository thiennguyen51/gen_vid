/* Render version: the callout card in the dọc frame — the same layers as Scene.tsx, numbers 1:1 with it and with
   scene.module.css (comments name the CSS rule each part mirrors). */
import type { DrawFn, SceneImages, SceneVideos } from '../../scenes/_kit/types';
import { baselineIn, layer } from '../../scenes/_kit/canvas';
import { BAND_TEX, DOC, WAVE, WHITE, barSolid, calloutFrame, lineBox, planOf, timingOf, sansFont, wavesD, type CardGeom, type Frame, type Piece } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { drawDim } from '../../scenes/_kit/dim';

type Ctx = CanvasRenderingContext2D;

/** <Footage> .footage: object-fit: cover over the frame (.blank: #888); a video (when set) is seeked to `vt` and drawn once the seek lands */
function drawFootage(ctx: Ctx, img: SceneImages, vids: SceneVideos, vt: number, W: number, H: number) {
  const v = vids.video;
  let src: CanvasImageSource | null = null, iw = 0, ih = 0;
  if (v) {
    const target = Math.min(vt, Math.max(0, (v.duration || vt) - .01));
    if (Math.abs(v.currentTime - target) > 1e-3 && !v.seeking) v.currentTime = target;
    src = v; iw = v.videoWidth; ih = v.videoHeight;
  } else if (img.footage) { src = img.footage; iw = img.footage.naturalWidth; ih = img.footage.naturalHeight; }
  if (!src || !iw || !ih) { ctx.fillStyle = '#888'; ctx.fillRect(0, 0, W, H); return; }
  const k = Math.max(W / iw, H / ih), dw = iw * k, dh = ih * k;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  ctx.restore();
}

/** <Text> .text: span at top = base − ascent, line-height = ascent + descent */
function drawText(ctx: Ctx, p: Piece) {
  const lb = lineBox(p.size, p.weight);
  ctx.font = sansFont(p.size, p.weight); ctx.fillStyle = p.color; ctx.textBaseline = 'alphabetic';
  ctx.fillText(p.text, p.x, baselineIn(ctx, p.base - lb.asc, lb.h));
}

/** <Bar> .cell: cells, solid or texture (bands.png cell (27, 0, 27×26) scaled to the cell; height + .5 like the CSS) */
function drawBar(ctx: Ctx, bar: CardGeom['bar'], solid: boolean[], color: string, bands: HTMLImageElement) {
  for (let i = 0; i < bar.rows * 2; i++) {
    const x = bar.x + (i & 1) * bar.cw, y = bar.y + (i >> 1) * bar.ch;
    if (solid[i]) { ctx.fillStyle = color; ctx.fillRect(x, y, bar.cw, bar.ch + .5); }
    else ctx.drawImage(bands, BAND_TEX.x, BAND_TEX.y, BAND_TEX.w, BAND_TEX.h, x, y, bar.cw, bar.ch + .5);
  }
}

/** <Card>: .layer opacity as one layer; .card white rounded box clipping the bar (+ .waves); .clip: rows clipped to
    bar → card edge */
function drawCard(ctx: Ctx, f: Frame, solid: boolean[], barColor: string, waves: boolean, bands: HTMLImageElement) {
  if (!f.card || f.alpha <= 0) return;
  const c = f.card, k = f.clip;
  layer(ctx, f.alpha, g => {
    g.save();
    g.beginPath(); g.roundRect(c.x, c.y, c.w, c.h, c.r); g.clip();                 // border-radius + overflow: hidden
    g.fillStyle = WHITE; g.fillRect(c.x, c.y, c.w, c.h);                           // .card background
    if (waves) {                                                                    // .wave path, stroke = gradient .wave0 → .wave1
      const gr = g.createLinearGradient(c.x + c.w * WAVE.fade0, 0, c.x + c.w * WAVE.fade1, 0);
      gr.addColorStop(0, hexA(WAVE.color, 0)); gr.addColorStop(1, hexA(WAVE.color, WAVE.a));
      g.strokeStyle = gr; g.lineWidth = WAVE.lw; g.stroke(new Path2D(wavesD(c.x, c.y, c.w, c.h)));
    }
    if (f.bar) drawBar(g, f.bar, solid, barColor, bands);
    g.restore();
    if (k.x1 > k.x0) {
      g.save(); g.beginPath(); g.rect(k.x0, k.y0, k.x1 - k.x0, k.y1 - k.y0); g.clip();
      for (const p of f.pieces) drawText(g, p);
      g.restore();
    }
  });
}

const hexA = (hex: string, a: number) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

export const draw: DrawFn<Values> = (ctx, t, img, values, vids) => {
  const v = fromSet(values, SET);
  const plan = planOf(DOC, v.captions, ...timingOf(v.captions, v.each)), f = calloutFrame(plan, t, v);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, DOC.W, DOC.H);                 // .root background
  drawFootage(ctx, img, vids, t, DOC.W, DOC.H);
  drawDim(ctx, v.dim, DOC.W, DOC.H);
  drawCard(ctx, f, f.bar ? barSolid(f.tick, f.bar.rows) : [], v.bar, false, img.bands);
};
