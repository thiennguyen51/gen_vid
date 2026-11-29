/* Render (canvas) version of Scene.tsx — the same pieces in the same order. Fixed styling mirrors scene.module.css. */
import type { DrawFn, SceneImages, SceneVideos } from '../../scenes/_kit/types';
import { drawFit } from '../../scenes/_kit/canvas';
import { stripes } from '../../scenes/_momo/cover.canvas';
import { chipStripes } from '../../scenes/_momo/motion';
import { H, HL, W, chipStripe, fontOf, headlineFrame, headlineLayout, sizeOf, stepOf, type ChipPiece, type ScriptPiece } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { drawDim } from '../../scenes/_kit/dim';

type Ctx = CanvasRenderingContext2D;

/** <video> with object-fit: cover over the frame (.bg); seeks to t (CanvasStage redraws when the seek lands) */
function drawVideoCover(ctx: Ctx, v: HTMLVideoElement, t: number) {
  const vt = Math.min(t, Math.max(0, (v.duration || 0) - .001));
  if (Math.abs(v.currentTime - vt) > 1e-3 && !v.seeking) v.currentTime = vt;
  const vw = v.videoWidth, vh = v.videoHeight; if (!vw || !vh) return;
  const k = Math.max(W / vw, H / vh), dw = vw * k, dh = vh * k;
  ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

function drawStory(ctx: Ctx, t: number, img: SceneImages, v: Values, videos: SceneVideos) {
  // .story background #F2F8D8 (shown until the picture loads), then .bg (object-fit: cover)
  ctx.fillStyle = '#F2F8D8'; ctx.fillRect(0, 0, W, H);
  if (v.video && videos.video) drawVideoCover(ctx, videos.video, t);
  else if (v.image && img.image) drawFit(ctx, img.image, 0, 0, W, H, 'cover');
  drawDim(ctx, v.dim, W, H);

  const f = headlineFrame(headlineLayout(v.line1, v.line2, stepOf(v.step), sizeOf(v.size)), t, v.accent);   // a few measureText: no cache

  for (const p of f.texts) { ctx.font = fontOf(p.fam, p.size); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.base); }   // .txt.d, colour per frame
  drawChips(ctx, f.chips, v.accent);
  drawScripts(ctx, f.scripts, v.accent);
}

/** Chip: rounded clip = the opened part (.chip), face (.face) + text (.chipText) inside */
function drawChips(ctx: Ctx, chips: ChipPiece[], accent: string) {
  for (const c of chips) {
    const b = c.box, st = chipStripes(b.h);
    if (c.open.w <= 0) continue;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(c.open.x, b.top, c.open.w, b.h, Math.min(st.radius, c.open.w / 2)); ctx.clip();
    ctx.fillStyle = accent; ctx.fillRect(b.x, b.top, b.w, b.h);
    stripes(ctx, b.x, b.top, b.w, b.h, st, chipStripe(accent));
    if (c.text) { ctx.font = fontOf('D', b.size); ctx.fillStyle = '#FFFFFF'; ctx.fillText(c.text.s, b.textX, c.text.base); }
    ctx.restore();
  }
}

/** Script: ghost part (.ghost 45 %) then full part, each a clip rect (.part), .sig.script */
function drawScripts(ctx: Ctx, scripts: ScriptPiece[], accent: string) {
  for (const s of scripts) {
    for (const [part, a] of [[s.ghost, HL.script.ghost], [s.full, 1]] as const) {
      if (!part) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(part[0], 0, part[1] - part[0], H); ctx.clip();
      ctx.globalAlpha = a; ctx.font = fontOf('SIG', s.size); ctx.fillStyle = accent; ctx.fillText(s.text, s.x, s.base);
      ctx.restore();
    }
  }
}

export const draw: DrawFn<Values> = (ctx, t, img, values, videos) => drawStory(ctx, t, img, fromSet(values, SET), videos);
