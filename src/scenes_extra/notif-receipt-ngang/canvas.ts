/* Render version of Scene.tsx — same layers and numbers (shared.ts); comments name the rule of scene.module.css
   each step mirrors. */
import { imageKey, type DrawFn } from '../../scenes/_kit/types';
import { layer } from '../../scenes/_kit/canvas';
import { CARD_C, RC, burstFrame, clipTime, cutOf, fontOf, notifBox, notifFrame, phaseB, receiptFrame, shotAt, shotsOf, zoomB, type Fam, type Placed, type Zoom } from './shared';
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

const N = RC.notif, K = RC.card;

type Box = { x: number; y: number; w: number; h: number; r: number };
function border(g: Ctx, { x, y, w, h, r }: Box, bw: number, color: string) {
  g.beginPath(); g.roundRect(x + bw / 2, y + bw / 2, w - bw, h - bw, r - bw / 2);   // box-sizing: border-box
  g.lineWidth = bw; g.strokeStyle = color; g.stroke();
}

function drawNotif(ctx: Ctx, f: ReturnType<typeof notifFrame>, text: string, x: number, y: number, icon: HTMLImageElement | undefined) {
  const b = notifBox(text, x, y);
  if (!f) return;
  layer(ctx, f.a, g => {
    g.translate(b.dx, b.dy);                                                                   // .notif: translate(dx, dy) to its position,
    g.translate(b.ax, b.ay); g.scale(f.s, f.s); g.translate(-b.ax, -b.ay);                     // then transform-origin + scale
    const gr = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    for (const [p, a] of N.fill) gr.addColorStop(p, `rgba(255,255,255,${a})`);
    g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, N.r); g.fillStyle = gr; g.fill();          // .notifCard
    border(g, { x: b.x, y: b.y, w: b.w, h: b.h, r: N.r }, N.borderW, N.border);                // .notifBorder
    if (icon) g.drawImage(icon, b.x + N.icon.dx, b.y + N.icon.dy, N.icon.size, N.icon.size);  // .notifIcon
    for (const l of b.lines) drawRuns(g, l.runs, l.base, 'S', N.text.color);                   // .notif --text
  });
}

function drawReceipt(ctx: Ctx, t: number, v: Values) {
  const b = t >= K.show ? burstFrame(t) : null;
  if (!b) return;
  ctx.save();
  if (b.blobs) {                                                  // .receipt: clip-path: path(blobs), nonzero
    ctx.beginPath();
    for (const [x, y, r] of b.blobs) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
    ctx.clip();
  }
  ctx.translate(CARD_C.x, CARD_C.y); ctx.scale(b.s, b.s); ctx.translate(-CARD_C.x, -CARD_C.y);   // .receiptZoom
  const gr = ctx.createLinearGradient(0, K.y, 0, K.y + K.h);
  for (const [p, g] of K.fill) gr.addColorStop(p, `rgb(${g},${g},${g})`);
  ctx.beginPath(); ctx.roundRect(K.x, K.y, K.w, K.h, K.r); ctx.fillStyle = gr; ctx.fill();   // .receiptCard
  border(ctx, K, K.borderW, K.border);                                                      // .receiptBorder
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';                                  // .receiptText (.label / .value)
  for (const g of receiptFrame(v.receipt, t, v.flash)) { ctx.font = fontOf('S', g.size, g.weight); ctx.fillStyle = g.color; ctx.fillText(g.text, g.x, g.base); }
  ctx.restore();
}

export const draw: DrawFn<Values> = (ctx, t, img, values, videos) => {
  const v = fromSet(values, SET);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, RC.W, RC.H);                                    // .root
  const shots = shotsOf(v), cur = shotAt(t, shots.length);
  if (cur) {                                                                                  // a notification shot
    const it = shots[cur.i], key = imageKey('notifs', cur.i);
    drawFootage(ctx, { img: it.kind === 'image' ? img[key] : undefined, video: it.kind === 'video' ? videos[key] : undefined, t, t0: cur.t0, W: RC.W, H: RC.H, z: { s: 1, cx: 0, cy: 0 } });
    drawDim(ctx, v.dim, RC.W, RC.H);
    drawNotif(ctx, notifFrame(t, cur.i, cur.t0), it.text, Number(v.notifX), Number(v.notifY), img.icon);
  } else {                                                                                    // the last shot
    const tb = phaseB(t, cutOf(v));
    drawFootage(ctx, { img: img.endBg, video: v.endVideo ? videos.endVideo : undefined, t: tb, t0: RC.cut, W: RC.W, H: RC.H, z: zoomB(tb) });
    drawDim(ctx, v.dim, RC.W, RC.H);
    drawReceipt(ctx, tb, v);
  }
  ctx.drawImage(img.logo, RC.logo.x, RC.logo.y, RC.logo.w, RC.logo.h);                       // .logo
};
