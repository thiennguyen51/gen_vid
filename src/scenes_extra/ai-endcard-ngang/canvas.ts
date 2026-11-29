/* Render version of Scene.tsx: footage, text rows, pill — the same layers, numbers 1:1 with it and with
   scene.module.css (comments name the CSS rule each part mirrors). */
import type { DrawFn, SceneImages, SceneVideos } from '../../scenes/_kit/types';
import { baselineIn } from '../../scenes/_kit/canvas';
import { PILL, PILL_FILL, footageK, layoutOf, lineBox, pieceAt, pillIn, sansFont, type Piece, type pillGeom } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { drawDim } from '../../scenes/_kit/dim';

type Ctx = CanvasRenderingContext2D;

/** <Footage> .footage: object-fit: cover over the frame (.blank: #888); a video (when set) is seeked to `vt` and drawn once the seek lands */
function drawFootage(ctx: Ctx, img: SceneImages, vids: SceneVideos, vt: number, W: number, H: number, zoom = 1) {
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
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);   // the push-in (footageK), about the centre
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  ctx.restore();
}

/** <Text> .text: span at top = base − ascent, line-height = ascent + descent */
function drawText(ctx: Ctx, p: Piece & { a?: number }) {
  const lb = lineBox(p.size, p.weight);
  ctx.save(); ctx.globalAlpha *= p.a ?? 1;
  ctx.font = sansFont(p.size, p.weight); ctx.fillStyle = p.color; ctx.textBaseline = 'alphabetic';
  ctx.fillText(p.text, p.x, baselineIn(ctx, p.base - lb.asc, lb.h));
  ctx.restore();
}

/** <Pill>: .pill ring (box-shadow 0 0 0 3px) + white part (90deg gradient), .label, .square (135deg gradient), .logo */
function drawPill(ctx: Ctx, gm: ReturnType<typeof pillGeom>, label: string, ink: string, logo: HTMLImageElement, a = 1, k = 1) {
  const { x, y, w, h, r } = gm;
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;   // the pop (pillIn): fade + scale about the pill's centre
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-(x + w / 2), -(y + h / 2));
  ctx.beginPath(); ctx.roundRect(x - PILL.ring, y - PILL.ring, w + PILL.ring * 2, h + PILL.ring * 2, r + PILL.ring);
  ctx.roundRect(x, y, w, h, r); ctx.fillStyle = PILL_FILL.ring; ctx.fill('evenodd');
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip();
  const g0 = ctx.createLinearGradient(x, 0, x + w, 0);
  g0.addColorStop(0, PILL_FILL.edge); g0.addColorStop(.35, PILL_FILL.mid); g0.addColorStop(.65, PILL_FILL.mid); g0.addColorStop(1, PILL_FILL.edge);
  ctx.fillStyle = g0; ctx.fillRect(x, y, w, h);
  drawText(ctx, { x: gm.textX, base: gm.base, size: gm.size, weight: 700, text: label, color: ink, row: 0, pink: false });
  // linear-gradient(135deg): direction (√½, √½), length = (w + h)·√½, centred on the box
  const s = gm.sq, cx = s.x + s.w / 2, cy = y + h / 2, L = (s.w + h) * Math.SQRT1_2 / 2, d = L * Math.SQRT1_2;
  const g1 = ctx.createLinearGradient(cx - d, cy - d, cx + d, cy + d);
  g1.addColorStop(0, PILL_FILL.sq0); g1.addColorStop(1, PILL_FILL.sq1);
  ctx.fillStyle = g1; ctx.fillRect(s.x, y, s.w, h);
  ctx.drawImage(logo, gm.logo.x, gm.logo.y, gm.logo.w, gm.logo.h);
  ctx.restore();
}

export const draw: DrawFn<Values> = (ctx, t, img, values, vids) => {
  const v = fromSet(values, SET);
  const L = layoutOf(v), pill = pillIn(t, L.rows);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1920, 1080);                   // .root background
  drawFootage(ctx, img, vids, t, 1920, 1080, footageK(t));
  drawDim(ctx, v.dim, 1920, 1080);
  for (const p of L.pieces) { const q = pieceAt(p, t, v.pink, v.ink); if (q) drawText(ctx, q); }
  drawPill(ctx, L.pill, v.label, '#000000', img.logo, pill.a, pill.s);
};
