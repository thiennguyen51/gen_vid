/* Render (canvas) phone playing the step's part of the screen recording — the same layers as VideoPhone.tsx.
   The canvas seeks its own <video>; the frame is drawn again when the seek lands (CanvasStage listens to 'seeked'). */
import { CARD, notchD } from './layout';
import { drawFrame } from './step.canvas';
import { MOMO, type MomoLook } from './look';
import { DIM, HL_BORDER_W, SCREEN, SCREEN_MASK, dimRing, phoneY } from './step.layout';
import { videoFrame, type Sub, type VPlan } from './video.layout';

type Ctx = CanvasRenderingContext2D;
const CARD_PATH = new Path2D(notchD(CARD)), MASK = new Path2D(SCREEN_MASK);

export function drawVideoPhone(ctx: Ctx, v: HTMLVideoElement, subs: Sub[], plan: VPlan, tl: number, leave = 0, look: MomoLook = MOMO) {
  const f = videoFrame(tl, subs, plan), c = f.cam, g = plan.geom, m = f.mark;
  if (Math.abs(v.currentTime - f.vt) > 1e-3 && !v.seeking) v.currentTime = f.vt;
  ctx.save();
  ctx.clip(CARD_PATH);
  ctx.translate(0, phoneY(tl, c.dy, leave));
  ctx.translate(c.cx, c.cy); ctx.scale(c.z, c.z); ctx.translate(-c.cx, -c.cy);
  ctx.save();
  ctx.clip(MASK);
  ctx.fillStyle = '#fff'; ctx.fillRect(SCREEN.x - 8, SCREEN.y - 8, SCREEN.w + 16, SCREEN.h + 16);
  ctx.drawImage(v, g.dx, g.dy, g.dw, g.dh);
  if (f.R && f.dim > 0) { ctx.fillStyle = `rgba(${DIM},${.42 * f.dim})`; ctx.fill(new Path2D(dimRing(f.R)), 'evenodd'); }
  ctx.restore();
  drawFrame(ctx);
  if (m) {
    ctx.save(); ctx.globalAlpha = m.a;
    ctx.beginPath(); ctx.roundRect(m.R.x, m.R.y, m.R.w, m.R.h, m.R.r); ctx.lineWidth = HL_BORDER_W; ctx.strokeStyle = look.hl; ctx.stroke();
    ctx.restore();
    if (m.tap?.ripple) { ctx.beginPath(); ctx.arc(m.cx, m.cy, m.tap.ripple.r, 0, Math.PI * 2); ctx.strokeStyle = `rgba(${look.hlRgb},${m.tap.ripple.a})`; ctx.lineWidth = m.tap.ripple.lw; ctx.stroke(); }
    if (m.tap?.dot) {
      ctx.save(); ctx.globalAlpha = m.tap.dot.a;
      ctx.beginPath(); ctx.arc(m.cx, m.cy, m.tap.dot.r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = `rgba(${look.hlRgb},.95)`; ctx.stroke();
      ctx.beginPath(); ctx.arc(m.cx, m.cy, m.tap.dot.r * .45, 0, Math.PI * 2); ctx.fillStyle = `rgba(${look.hlRgb},.85)`; ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}
