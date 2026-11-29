/* Render (canvas) version of Scene.tsx — the same pieces in the same order; numbers from shared.ts, which
   mirror the rules of scene.module.css (named next to each piece). */
import type { DrawFn, SceneImages, SceneVideos } from '../../scenes/_kit/types';
import { drawFit, scaleAbout } from '../../scenes/_kit/canvas';
import { palette } from '../../scenes/_banner/layout';
import {
  ART, BANDS, CHEVRON, DOT, H, HEAD, LOGO, PANEL_FILL, STRIPES, W, bandFlip, bulletReveal, bulletT0, fontBul, fontHead, headColor,
  headReveal, noticeLayout, panelIn, panelPts, stripeColor, stripesD, type Bullet, type HeadRow,
} from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';

let stripesPath: Path2D | null = null;
const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

type Ctx = CanvasRenderingContext2D;
type Layout = ReturnType<typeof noticeLayout>;

/** stripes svg <path d={STRIPES_D}>, horizontal linearGradient .fade0 → .fade1 (var(--stripe), stop-opacity 0 → 1) */
function drawStripes(ctx: Ctx, bg: string) {
  const sc = stripeColor(bg), g = ctx.createLinearGradient(STRIPES.x0, 0, STRIPES.x1, 0);
  g.addColorStop(0, rgba(sc, 0)); g.addColorStop(1, rgba(sc, 1));
  stripesPath ??= new Path2D(stripesD());
  ctx.fillStyle = g; ctx.fill(stripesPath);
}

/** .art video: seeked to t, object-fit: cover in ART */
function drawArtVideo(ctx: Ctx, t: number, vid: HTMLVideoElement) {
  const vt = Math.min(t, Math.max(0, (vid.duration || 0) - .001));
  if (Math.abs(vid.currentTime - vt) > 1e-3 && !vid.seeking) vid.currentTime = vt;
  const vw = vid.videoWidth, vh = vid.videoHeight;
  if (vw && vh) {   // .art object-fit: cover
    const k = Math.max(ART.w / vw, ART.h / vh), dw = vw * k, dh = vh * k;
    ctx.beginPath(); ctx.rect(ART.x, ART.y, ART.w, ART.h); ctx.clip();
    ctx.drawImage(vid, ART.x + (ART.w - dw) / 2, ART.y + (ART.h - dh) / 2, dw, dh);
  }
}

/** .panel: clip-path polygon, background PANEL_FILL; .art: cover-fitted in ART, scaled about its transform-origin (ax, ay) */
function drawPanel(ctx: Ctx, t: number, img: SceneImages, v: Values, videos: SceneVideos) {
  const p = panelIn(t);
  ctx.save();
  ctx.beginPath(); panelPts(p.bodyL, p.stripL).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip();
  ctx.fillStyle = PANEL_FILL; ctx.fillRect(0, 0, W, H);
  scaleAbout(ctx, ART.ax, ART.ay, p.s);
  const vid = v.artVideo ? videos.artVideo : undefined;
  if (vid) drawArtVideo(ctx, t, vid);
  else if (v.art && img.art) drawFit(ctx, img.art, ART.x, ART.y, ART.w, ART.h, 'cover');
  ctx.restore();
}

/** .bands <img>: transform scale(fx, fy) about its centre */
function drawBands(ctx: Ctx, t: number, img: SceneImages) {
  const [fx, fy] = bandFlip(t);
  ctx.save();
  ctx.translate(BANDS.x + BANDS.w / 2, BANDS.y + BANDS.h / 2); ctx.scale(fx, fy);
  ctx.drawImage(img.bands, -BANDS.w / 2, -BANDS.h / 2, BANDS.w, BANDS.h);
  ctx.restore();
}

/** .head rows (font + letter-spacing of .head, baseline at r.base + dy); .title colour var(--accent), the kicker's animated */
function drawHead(ctx: Ctx, t: number, head: HeadRow[], accent: string, hasKicker: boolean) {
  ctx.textBaseline = 'alphabetic';
  for (const r of head) {
    const rv = headReveal(t, r.kicker, r.i - (hasKicker ? 1 : 0));
    if (rv.a <= 0) continue;
    ctx.save(); ctx.globalAlpha = rv.a; ctx.font = fontHead(); ctx.letterSpacing = `${HEAD.tracking}px`; ctx.fillStyle = headColor(r.kicker, accent, rv.c);
    ctx.fillText(r.text, HEAD.x, r.base + rv.dy); ctx.restore();
  }
}

/** bullet dots (svg <g> translate + scale; .dot fill var(--accent), .chevron stroke) */
function drawDots(ctx: Ctx, bullets: Bullet[], scale: number, accent: string) {
  for (const b of bullets) {
    ctx.save(); ctx.translate(DOT.cx, b.dotY); ctx.scale(scale, scale);
    ctx.beginPath(); ctx.arc(0, 0, DOT.r, 0, Math.PI * 2); ctx.fillStyle = accent; ctx.fill();
    ctx.beginPath(); CHEVRON.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = '#fff'; ctx.lineWidth = CHEVRON.lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
}

/** the .bul / .bold runs (#000) */
function drawBulletText(ctx: Ctx, bullets: Bullet[], a: number, dy: number) {
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#000';
  for (const b of bullets) for (const row of b.rows) for (const r of row.runs) { ctx.font = fontBul(r.bold); ctx.fillText(r.text, r.x, row.base + dy); }
  ctx.restore();
}

/** bullets: dots, then the text */
function drawBullets(ctx: Ctx, t: number, L: Layout, accent: string, hasKicker: boolean) {
  const br = bulletReveal(t, bulletT0(L.head.length - (hasKicker ? 1 : 0)));
  if (br.dot > 0) drawDots(ctx, L.bullets, br.dot, accent);
  if (br.a > 0) drawBulletText(ctx, L.bullets, br.a, br.dy);
}

export const draw: DrawFn<Values> = (ctx, t, img, values, videos) => {
  const v = fromSet(values, SET);
  // .root: background var(--bg)
  const bg = palette(v.theme).bg;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  drawStripes(ctx, bg);
  drawPanel(ctx, t, img, v, videos);
  drawBands(ctx, t, img);
  ctx.drawImage(img.logo, LOGO.x, LOGO.y, LOGO.w, LOGO.h);   // .logo
  const L = noticeLayout(v.kicker, v.title, v.bullets), hasKicker = L.head.some(r => r.kicker);
  drawHead(ctx, t, L.head, v.accent, hasKicker);
  drawBullets(ctx, t, L, v.accent, hasKicker);
};
