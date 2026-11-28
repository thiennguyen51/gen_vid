/* Render version: same frame + pieces as Scene.tsx (drawCard / drawBands / drawFooter / drawPieces mirror its Card /
   Bands / Footer / Pieces; CSS rules of scene.module.css named below). coverFrame = coverParts' title + sub pieces;
   their fonts = .title / .titleScript / .sub / .subBold / .subScript in scene.module.css. */
import type { DrawFn, SceneImages } from '../_kit/types';
import type { Values } from './config';
import { BAND, BLACK, CARD_BG, CARD_D, FOOTER, H, PINK, SEAM, W, bandCells, coverFrame, type Piece } from './shared';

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
/** badge: the service badge picture (its input), drawn at the logo's height with its own width */
function drawFooter(ctx: Ctx, img: SceneImages, b: HTMLImageElement | null, at: keyof typeof FOOTER = 'card') {
  const f = FOOTER[at];
  ctx.drawImage(img.logo, f.logo.x, f.logo.y, f.logo.w, f.logo.h);
  if (b) ctx.drawImage(b, f.badge.x, f.badge.y, b.naturalWidth * f.badge.h / b.naturalHeight, f.badge.h);
}

/** Pieces — span (.piece + the scene's font class) at (x, base + dy), clip-path inset up to clipRight for a script word */
function drawPieces(ctx: Ctx, pieces: Piece[]) {
  for (const p of pieces) for (const r of p.runs) {
    ctx.save();
    if (p.clipRight !== null) { ctx.beginPath(); ctx.rect(r.x - 100, 0, p.clipRight - r.x + 100, H); ctx.clip(); }
    ctx.font = r.font; ctx.fillStyle = p.color; ctx.textBaseline = 'alphabetic';
    ctx.fillText(r.text, r.x, p.base + p.dy);
    ctx.restore();
  }
}

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  drawCard(ctx, undefined, () => drawPieces(ctx, coverFrame(t, v)));
  drawBands(ctx, t, img);
  drawFooter(ctx, img, v.badge ? img.badge : null);
};
