/* Render version: the picture (footage + card + pill) is drawn once into an offscreen canvas, then drawn scaled about
   the zoom centre — mirrored tiles around it when smaller than the frame, averaged copies for the streaks (as Scene.tsx).
   The pieces are the same layers as Scene.tsx, numbers 1:1 with it and with scene.module.css (comments name the CSS
   rule each part mirrors). */
import type { DrawFn, SceneImages, SceneVideos } from '../../scenes/_kit/types';
import { baselineIn, layer } from '../../scenes/_kit/canvas';
import { BAND_TEX, NGANG, NGANG_BAR, PILL, PILL_FILL, WAVE, WHITE, ZOOM, layoutOf, lineBox, sansFont, tilesFor, wavesD, zoomCopies, type CardGeom, type Frame, type Piece, type pillGeom } from './shared';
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

/** <Pill>: .pill ring (box-shadow 0 0 0 3px) + white part (90deg gradient), .label, .square (135deg gradient), .logo */
function drawPill(ctx: Ctx, gm: ReturnType<typeof pillGeom>, label: string, ink: string, logo: HTMLImageElement) {
  const { x, y, w, h, r } = gm;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x - PILL.ring, y - PILL.ring, w + PILL.ring * 2, h + PILL.ring * 2, r + PILL.ring);
  ctx.roundRect(x, y, w, h, r); ctx.fillStyle = PILL_FILL.ring; ctx.fill('evenodd');
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip();
  const g0 = ctx.createLinearGradient(x, 0, x + w, 0);
  g0.addColorStop(0, PILL_FILL.edge); g0.addColorStop(.35, PILL_FILL.mid); g0.addColorStop(.65, PILL_FILL.mid); g0.addColorStop(1, PILL_FILL.edge);
  ctx.fillStyle = g0; ctx.fillRect(x, y, w, h);
  drawText(ctx, { x: gm.textX, base: gm.base, size: gm.size, weight: 700, text: label, color: ink });
  // linear-gradient(135deg): direction (√½, √½), length = (w + h)·√½, centred on the box
  const s = gm.sq, cx = s.x + s.w / 2, cy = y + h / 2, L = (s.w + h) * Math.SQRT1_2 / 2, d = L * Math.SQRT1_2;
  const g1 = ctx.createLinearGradient(cx - d, cy - d, cx + d, cy + d);
  g1.addColorStop(0, PILL_FILL.sq0); g1.addColorStop(1, PILL_FILL.sq1);
  ctx.fillStyle = g1; ctx.fillRect(s.x, y, s.w, h);
  ctx.drawImage(logo, gm.logo.x, gm.logo.y, gm.logo.w, gm.logo.h);
  ctx.restore();
}

const hexA = (hex: string, a: number) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

const { W, H } = NGANG;
let pic: HTMLCanvasElement | null = null;

export const draw: DrawFn<Values> = (ctx, t, img, values, vids) => {
  const v = fromSet(values, SET);
  pic ??= document.createElement('canvas');
  if (pic.width !== W || pic.height !== H) { pic.width = W; pic.height = H; }
  const g = pic.getContext('2d')!, L = layoutOf(v);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
  drawFootage(g, img, vids, t, W, H);
  drawDim(g, v.dim, W, H);
  drawCard(g, L.f, NGANG_BAR, v.bar, true, img.bands);
  drawPill(g, L.pill, v.label, '#000000', img.logo);

  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);                     // .root background
  zoomCopies(t).forEach((s, i) => {
    ctx.save();
    ctx.globalAlpha = 1 / (i + 1);                                       // .copy: opacity 1/(i+1) over the previous copies
    ctx.translate(ZOOM.cx, ZOOM.cy); ctx.scale(s, s); ctx.translate(-ZOOM.cx, -ZOOM.cy);   // .copy: transform-origin + scale(s)
    for (const ty of tilesFor(s)) for (const tx of tilesFor(s)) {
      ctx.save();
      ctx.translate(tx === 1 ? 2 * W : 0, ty === 1 ? 2 * H : 0); ctx.scale(tx ? -1 : 1, ty ? -1 : 1);   // .tile: mirror(tx, ty)
      ctx.drawImage(pic!, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  });
};
