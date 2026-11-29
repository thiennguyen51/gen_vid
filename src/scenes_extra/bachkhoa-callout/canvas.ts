/* Render version of Scene.tsx — same pieces, numbers from shared.ts (CSS rules of scene.module.css named below);
   drawCard / drawBands / drawFooter mirror its Card / Bands / Footer. */
import type { DrawFn, SceneImages } from '../../scenes/_kit/types';
import { drawFit, scaleAbout } from '../../scenes/_kit/canvas';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { BAND, BLACK, BOX, CARD_BG, FOOTER, H, ICON, ILL, OFFSET, PINK, SEAM, TICK, TICK_LEN, W, badgeW, bandCells, calloutFrame, cardD, iconOf, illScale } from './shared';

type Ctx = CanvasRenderingContext2D;
const cardPaths = new Map<string, Path2D>();
const cardClip = (d: string) => { let p = cardPaths.get(d); if (!p) { p = new Path2D(d); cardPaths.set(d, p); } return p; };

/** Card: black frame (.black), then the card shape `d` filled (.card: clip-path, background --fill); `inside` draws clipped to the card */
function drawCard(ctx: Ctx, d: string, fill = CARD_BG, inside?: () => void) {
  ctx.fillStyle = BLACK; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.clip(cardClip(d));
  ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H);
  inside?.();
  ctx.restore();
}

/** Bands (.bands, clip y0–y1) — texture cells (.tex): band_tex.png stretched to the cell (background-size 100% 100%); solid cells (.solid) + SEAM */
function drawBands(ctx: Ctx, ts: number, img: SceneImages) {
  ctx.save();
  ctx.beginPath(); ctx.rect(0, BAND.y0, W, BAND.y1 - BAND.y0); ctx.clip();
  for (const c of bandCells(ts)) {
    if (c.solid) { ctx.fillStyle = PINK; ctx.fillRect(c.x, c.y, BAND.cw + SEAM, BAND.ch + SEAM); }
    else ctx.drawImage(img.bandTex, c.x, c.y, BAND.cw, BAND.ch);
  }
  ctx.restore();
}

/** Footer: .logo / .badge */
/** badge: the service badge picture (its input), drawn at the logo's height with its own width */
function drawFooter(ctx: Ctx, img: SceneImages, b: HTMLImageElement | null, at: keyof typeof FOOTER = 'card') {
  const f = FOOTER[at];
  ctx.drawImage(img.logo, f.logo.x, f.logo.y, f.logo.w, f.logo.h);
  if (b) ctx.drawImage(b, f.badge.x, f.badge.y, b.naturalWidth * f.badge.h / b.naturalHeight, f.badge.h);
}

function drawIcon(ctx: Ctx, kind: string, accent: string, x: number, y: number, tick: number) {
  const S = ICON.s, B = ICON.border, k = kind.trim();
  ctx.fillStyle = ICON.rim; ctx.beginPath(); ctx.roundRect(x, y, S, S, ICON.r); ctx.fill();                                    // .icon
  ctx.fillStyle = ICON.fill; ctx.beginPath(); ctx.roundRect(x + B, y + B, S - B * 2, S - B * 2, ICON.r - B / 2); ctx.fill();   // .iconFill
  ctx.save(); ctx.translate(x, y);
  if (k === 'check' && tick > 0) {                 // .tick: <polyline> stroke-dasharray
    ctx.beginPath(); TICK.pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.setLineDash([TICK_LEN * tick, TICK_LEN]); ctx.lineWidth = TICK.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = accent; ctx.stroke();
  } else if (k === 'clock') {                      // .clockFace + .clockHands
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(S / 2, S / 2, S * .25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(S / 2, S / 2 - S * .14); ctx.lineTo(S / 2, S / 2); ctx.lineTo(S / 2 + S * .09, S / 2 + S * .08);
    ctx.lineWidth = S * .05; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'; ctx.stroke();
  } else if (k && k !== 'check') {                  // .label: <text> middle / central
    ctx.font = `700 ${S * .32}px 'Momo Trust Sans',system-ui,sans-serif`; ctx.fillStyle = accent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(k, S / 2, S / 2);
  }
  ctx.restore();
}

export const draw: DrawFn<Values> = (ctx, t, img, values) => {
  const v = fromSet(values, SET);
  const f = calloutFrame(t, v), b = f.box, L = BOX.line;
  drawCard(ctx, cardD(v.badge ? badgeW(img.badge) : null), undefined, () => {
    if (v.illus && img.illus) {                     // .illus: object-fit cover, transform-origin (cx, cy), scale(k)
      ctx.save(); scaleAbout(ctx, ILL.cx, ILL.cy, illScale(t)); drawFit(ctx, img.illus, ILL.x, ILL.y, ILL.w, ILL.h, 'cover'); ctx.restore();
    }
    ctx.fillStyle = v.accent; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, BOX.r); ctx.fill();   // .box
    ctx.save();
    ctx.beginPath(); ctx.roundRect(b.x + L, b.y + L, b.w - L * 2, b.h - L * 2, BOX.r - L); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();   // .inside
    ctx.fillStyle = v.accent;
    for (const l of f.lines) if (l.show) for (const r of l.runs) { ctx.font = r.font; ctx.fillText(r.text, r.x, l.base + l.dy); }   // .text / .bold / .script
    ctx.restore();
    drawIcon(ctx, iconOf(v), v.accent, b.x + ICON.dx, b.y + ICON.dy, f.tick);
  });
  drawBands(ctx, t + OFFSET, img);
  drawFooter(ctx, img, v.badge ? img.badge : null);
};
