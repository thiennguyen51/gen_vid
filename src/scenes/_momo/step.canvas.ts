/* Render (canvas) building blocks of the MoMo step — the same pieces as Step.tsx. */
import type { SceneImages } from '../_kit/types';
import { layer, scaleAbout } from '../_kit/canvas';
import { CARD, notchD } from './layout';
import { FRAME, PHONE, STEP_CARD } from './step.layout';
import { MOMO, type MomoLook } from './look';

type Ctx = CanvasRenderingContext2D;
const CARD_PATH = new Path2D(notchD(CARD));
const FR = {
  rim: new Path2D(FRAME.rim), inner: new Path2D(FRAME.inner), bezel: new Path2D(FRAME.bezel),
  island: new Path2D(FRAME.island), buttons: FRAME.buttons.map(d => new Path2D(d)),
};

export function drawStepCard(ctx: Ctx, img: SceneImages, a = 1, s = 1, look: MomoLook = MOMO) {
  layer(ctx, a, g => {
    scaleAbout(g, (CARD.x0 + CARD.x1) / 2, (CARD.y0 + CARD.y1) / 2, s);
    g.clip(CARD_PATH);
    g.fillStyle = look.stepBase; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    g.globalAlpha = STEP_CARD.alpha; g.drawImage(img.card, 0, 0);
  });
}

export function drawFrame(ctx: Ctx) {
  const F = FRAME, c = F.colors;
  const g = ctx.createLinearGradient(PHONE.x, 0, PHONE.x + PHONE.w, 0);
  for (const [o, col] of F.rimStops) g.addColorStop(o, col);
  ctx.fillStyle = g; ctx.fill(FR.rim, 'evenodd');
  ctx.fillStyle = c.inner; ctx.fill(FR.inner, 'evenodd');
  ctx.fillStyle = c.bezel; ctx.fill(FR.bezel, 'evenodd');
  ctx.fillStyle = c.island; ctx.fill(FR.island);
  ctx.fillStyle = c.cam1; ctx.beginPath(); ctx.arc(F.camera.cx, F.camera.cy, F.camera.r1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.cam2; ctx.beginPath(); ctx.arc(F.camera.cx, F.camera.cy, F.camera.r2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.button; FR.buttons.forEach(p => ctx.fill(p));
}
