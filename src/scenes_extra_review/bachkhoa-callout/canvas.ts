/* Render version of Scene.tsx — same pieces, numbers from shared.ts (CSS rules of scene.module.css named below);
   drawCard / drawBands / drawFooter mirror its Card / Bands / Footer. */
import type { DrawFn, SceneImages } from '../_kit/types';
import { drawFit, scaleAbout } from '../_kit/canvas';
import type { Values } from './config';
import { BAND, BLACK, BOX, CARD_BG, CARD_D, FOOTER, H, ICON, ILL, OFFSET, PINK, SEAM, TICK, TICK_LEN, W, bandCells, calloutFrame, illScale, type Rect } from './shared';

type Ctx = CanvasRenderingContext2D;
let cardPath: Path2D | null = null;
const cardClip = () => (cardPath ??= new Path2D(CARD_D));

/** Card: black frame (.black), then the card shape filled (.card: clip-path CARD_D, background --fill); `inside` draws clipped to the card */
function drawCard(ctx: Ctx, fill = CARD_BG, inside?: () => void) {
  ctx.fillStyle = BLACK; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.clip(cardClip());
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
function drawFooter(ctx: Ctx, img: SceneImages, at: keyof typeof FOOTER = 'card') {
  const f = FOOTER[at], d = (im: HTMLImageElement, r: Rect) => ctx.drawImage(im, r.x, r.y, r.w, r.h);
  d(img.logo, f.logo); d(img.badge, f.badge);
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

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const f = calloutFrame(t, v), b = f.box, L = BOX.line;
  drawCard(ctx, undefined, () => {
    if (v.illus && img.illus) {                     // .illus: object-fit cover, transform-origin (cx, cy), scale(k)
      ctx.save(); scaleAbout(ctx, ILL.cx, ILL.cy, illScale(t)); drawFit(ctx, img.illus, ILL.x, ILL.y, ILL.w, ILL.h, 'cover'); ctx.restore();
    }
    ctx.fillStyle = v.accent; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, BOX.r); ctx.fill();   // .box
    ctx.save();
    ctx.beginPath(); ctx.roundRect(b.x + L, b.y + L, b.w - L * 2, b.h - L * 2, BOX.r - L); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();   // .inside
    ctx.fillStyle = v.accent;
    for (const l of f.lines) if (l.show) for (const r of l.runs) { ctx.font = r.font; ctx.fillText(r.text, r.x, l.base + l.dy); }   // .text / .bold / .script
    ctx.restore();
    drawIcon(ctx, v.icon, v.accent, b.x + ICON.dx, b.y + ICON.dy, f.tick);
  });
  drawBands(ctx, t + OFFSET, img);
  drawFooter(ctx, img);
};
