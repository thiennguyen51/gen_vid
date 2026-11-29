/* Render version of Scene.tsx — same layers and numbers (shared.ts); comments name the rule of scene.module.css
   each step mirrors. */
import type { DrawFn } from '../../scenes/_kit/types';
import { layer } from '../../scenes/_kit/canvas';
import { notchD } from '../../scenes/_momo/layout';
import { BAND, BAND_SOLID, bandPattern } from '../../scenes/_momo/motion';
import { CP, bandTick, captionFrame, clipTime, fontOf, frameSpec, notifBox, notifPop, type Fam, type Placed, type Zoom } from './shared';
import type { Values } from './config';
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

const N = CP.notif;
const paths = new Map<string, Path2D>();
function path(d: string) {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    if (paths.size > 50) paths.clear();
    paths.set(d, p);
  }
  return p;
}

function drawBands(ctx: Ctx, t: number, tex: HTMLImageElement) {
  const k = bandTick(t);
  BAND.groups.forEach((gy, g) => bandPattern(k + 1, g === 0 ? 0 : 1).forEach((solid, i) => {
    const x = CP.bands.x + (i & 1) * BAND.cw, y = CP.bands.y + gy + (i >> 1) * BAND.ch;   // .bands + .cell
    if (solid) { ctx.fillStyle = BAND_SOLID; ctx.fillRect(x, y, BAND.cw, BAND.ch + .5); }  // .solid
    else ctx.drawImage(tex, BAND.cw, 0, BAND.cw, 26, x, y, BAND.cw, BAND.ch + .5);         // .tex: texture cell = artwork (27, 0, 27×26)
  }));
}

function drawNotif(ctx: Ctx, t: number, icon: HTMLImageElement | undefined, v: Values) {
  const p = notifPop(t), b = notifBox(v.notif);
  if (!p) return;
  layer(ctx, p.a, g => {
    g.translate(b.ax, b.ay); g.scale(p.s, p.s); g.translate(-b.ax, -b.ay);                    // .notif: transform-origin + scale
    const gr = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    for (const [q, a] of N.fill) gr.addColorStop(q, `rgba(255,255,255,${a})`);
    g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, N.r); g.fillStyle = gr; g.fill();          // .notifCard
    g.beginPath(); g.roundRect(b.x + N.borderW / 2, b.y + N.borderW / 2, b.w - N.borderW, b.h - N.borderW, N.r - N.borderW / 2);
    g.lineWidth = N.borderW; g.strokeStyle = N.border; g.stroke();                              // .notifBorder (border-box)
    if (icon) g.drawImage(icon, b.x + N.icon.dx, b.y + N.icon.dy, N.icon.size, N.icon.size);  // .notifIcon
    for (const l of b.lines) drawRuns(g, l.runs, l.base, 'S', N.text.color, () => N.text.bold);   // .notif --text / --bold
  });
}

export const draw: DrawFn<Values> = (ctx, t, img, v, videos) => {
  ctx.fillStyle = '#FDEBF4'; ctx.fillRect(0, 0, CP.W, CP.H);                                  // .root
  ctx.drawImage(img.frame, 0, 0, CP.W, CP.H);                                                  // .frame
  const bw = v.badge && img.badge ? img.badge.naturalWidth * CP.badge.h / img.badge.naturalHeight : 0;
  ctx.save();
  ctx.clip(path(notchD(frameSpec(bw), CP.frameR)));                                            // .scene: clip-path var(--notch)
  drawFootage(ctx, { img: t >= CP.cut && v.bg2 ? img.bg2 : img.bg, video: v.video ? videos.video : undefined, t, W: CP.W, H: CP.H, z: { s: 1, cx: 0, cy: 0 } });
  drawDim(ctx, v.dim, CP.W, CP.H);                                                             // inside the notch clip
  ctx.restore();
  drawBands(ctx, t, img.bands);
  ctx.drawImage(img.logo, CP.logo.x, CP.logo.y, CP.logo.w, CP.logo.h);                        // .logo
  if (bw) ctx.drawImage(img.badge, CP.badge.x, CP.badge.y, bw, CP.badge.h);                   // .badge
  drawNotif(ctx, t, img.icon, v);
  ctx.font = fontOf('D', CP.cap.size); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';   // .cap
  for (const g of captionFrame(v.caption1, v.caption2, t)) {
    ctx.save();
    if (g.clipBottom !== undefined) { ctx.beginPath(); ctx.rect(0, 0, CP.W, g.clipBottom); ctx.clip(); }   // .mask: overflow: hidden
    ctx.fillStyle = g.color; ctx.fillText(g.text, g.x, g.base);
    ctx.restore();
  }
};
