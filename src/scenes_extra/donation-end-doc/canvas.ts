/* Render (canvas) version of Scene.tsx — same layers, same order. Fixed styling mirrors scene.module.css. */
import type { DrawFn, SceneImages } from '../../scenes/_kit/types';
import { mix } from '../../scenes/_kit/anim';
import { scaleAbout } from '../../scenes/_kit/canvas';
import { BADGE, BAND_FADE, BANDS_D, CARD_D, CARD_STITCH, ECG_D, ECG_W, HEART, HEART_D, HEART_STITCH, H, LOGO, PEOPLE, SHADOW,
  STITCH_D, STITCH_INK, TEXT, W, ecgTrim, fontOf, heartScale, measure, peopleDx, slotRect, textDy, groundOf } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';

type Ctx = CanvasRenderingContext2D;
const P = { bands: new Path2D(BANDS_D), card: new Path2D(CARD_D), heart: new Path2D(HEART_D), ecg: new Path2D(ECG_D), stitch: new Path2D(STITCH_D) };

/** the stitches never move: drawn once per (colour, dashes) into a frame-size layer */
const stitchLayers = new Map<string, HTMLCanvasElement>();
function stitches(color: string, s: { w: number; dash: number[] }) {
  const key = [color, s.w, ...s.dash].join(' ');
  let c = stitchLayers.get(key);
  if (!c) {
    if (stitchLayers.size > 6) stitchLayers.clear();
    c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.strokeStyle = color; g.lineWidth = s.w; g.setLineDash(s.dash); g.stroke(P.stitch);
    stitchLayers.set(key, c);
  }
  return c;
}

function person(ctx: Ctx, slot: typeof PEOPLE.left, im: HTMLImageElement | undefined, dx: number) {
  const s = slot.shadow;
  ctx.save(); ctx.translate(dx, 0);
  ctx.beginPath(); ctx.ellipse(s.cx, s.cy, s.rx, s.ry, 0, 0, Math.PI * 2); ctx.fillStyle = SHADOW; ctx.fill();
  if (im) { const r = slotRect(slot, im.naturalWidth, im.naturalHeight); ctx.drawImage(im, r.x, r.y, r.w, r.h); }
  ctx.restore();
}

function drawDonation(ctx: Ctx, t: number, img: SceneImages, v: Values) {
  // .donation (OUTER) + bands (linear gradient: band colour, alpha 0 → 1 along x: .fade0 → .fade1)
  const gr = groundOf(v.theme);
  ctx.fillStyle = gr.outer; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(BAND_FADE.x0, 0, BAND_FADE.x1, 0), rgb = gr.band.match(/\w\w/g)!.map(h => parseInt(h, 16)).join(',');
  g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(1, `rgba(${rgb},1)`);
  ctx.fillStyle = g; ctx.fill(P.bands);

  // .card (clip-path: var(--card-path) = CARD_D, background: var(--card)) + .cardStitch
  ctx.save();
  ctx.clip(P.card);
  ctx.fillStyle = v.card; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(stitches(mix(v.card, STITCH_INK, CARD_STITCH.k), CARD_STITCH), 0, 0);

  // heart group: scale about the anchor; its stitches stay on the frame, cut by the scaled heart (.heart, .heartStitch, .outline)
  const frame = ctx.getTransform();
  ctx.save();
  scaleAbout(ctx, HEART.ax, HEART.ay, heartScale(t));
  ctx.fillStyle = v.heart; ctx.fill(P.heart);
  ctx.save(); ctx.clip(P.heart); ctx.setTransform(frame);
  ctx.drawImage(stitches(mix(v.heart, STITCH_INK, HEART_STITCH.k), HEART_STITCH), 0, 0);
  ctx.restore();
  ctx.strokeStyle = v.outline; ctx.lineWidth = HEART.lw; ctx.stroke(P.heart);
  const trim = ecgTrim(t);
  if (trim) {      // .ecg; stroke-dasharray: <visible> 100000, stroke-dashoffset: −from
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = ECG_W; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([trim[1] - trim[0], 100000]); ctx.lineDashOffset = -trim[0]; ctx.stroke(P.ecg);
  }
  ctx.restore();

  // .headline (white)
  ctx.font = fontOf('D', TEXT.size); ctx.fillStyle = '#FFFFFF';
  [v.line1, v.line2].map(l => l.trim()).forEach((l, i) => {
    if (l && t >= TEXT.starts[i]) ctx.fillText(l, TEXT.cx - measure(l, 'D', TEXT.size) / 2, TEXT.bases[i] + textDy(t, i));
  });

  // people + their ground shadows (.shadow, .figure .piggy / .kid)
  if (t >= PEOPLE.t0) {
    person(ctx, PEOPLE.left, v.left ? img.left : undefined, peopleDx(t, PEOPLE.left.dx0));
    person(ctx, PEOPLE.right, v.right ? img.right : undefined, peopleDx(t, PEOPLE.right.dx0));
  }
  ctx.restore();

  ctx.drawImage(img.logo, LOGO.x, LOGO.y, LOGO.w, LOGO.h);      // .logo
  if (v.badge && img.badge) {      // .badge: object-fit: contain, object-position: left centre
    const k = Math.min(BADGE.w / img.badge.naturalWidth, BADGE.h / img.badge.naturalHeight), w = img.badge.naturalWidth * k, h = img.badge.naturalHeight * k;
    ctx.drawImage(img.badge, BADGE.x, BADGE.y + (BADGE.h - h) / 2, w, h);
  }
}

export const draw: DrawFn<Values> = (ctx, t, img, values) => drawDonation(ctx, t, img, fromSet(values, SET));
