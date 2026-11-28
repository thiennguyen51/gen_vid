/* Render version of Scene.tsx — same pieces in the same order, numbers from shared.ts (CSS rules of scene.module.css named below);
   drawCard / drawBands / drawFooter / drawPieces mirror its Card / Bands / Footer / Pieces. */
import type { DrawFn, SceneImages } from '../_kit/types';
import { scaleAbout } from '../_kit/canvas';
import type { Values } from './config';
import { BAND, BLACK, BODY_R, BTN_PAD, BTN_R, C, CARD_BG, CARD_D, FONT, FOOTER, H, HEAD, OFFSET, PANEL, PINK, POP, SEAM, SHIELD_DOT, STRIP_R, TEXT_X, W,
  bandCells, glintPts, panelFrame, shieldD, type Item, type Piece, type Rect } from './shared';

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

const text = (ctx: Ctx, s: string, x: number, base: number, font: string, color: string) => { ctx.font = font; ctx.fillStyle = color; ctx.fillText(s, x, base); };
const rr = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[], color: string) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); };
const paths = new Map<string, Path2D>();
const path = (d: string) => { let p = paths.get(d); if (!p) { p = new Path2D(d); paths.set(d, p); } return p; };

function drawButton(ctx: Ctx, b: Extract<Item, { kind: 'button' }>, dy: number, k: number, ox: number, oy: number, glint: number | null) {
  ctx.save();
  ctx.translate(b.x, b.y + dy); scaleAbout(ctx, ox, oy, k);         // .button: transform-origin (ox, oy) scale(k)
  rr(ctx, 0, 0, b.w, b.h, BTN_R, C.button);                          // .face
  if (glint !== null) {                                              // .glint
    ctx.save(); ctx.beginPath(); ctx.roundRect(0, 0, b.w, b.h, BTN_R); ctx.clip();
    ctx.beginPath(); glintPts(b.w, b.h, glint).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.restore();
  }
  text(ctx, b.text, BTN_PAD, b.base - b.y, FONT.button, '#fff');    // .buttonText
  ctx.restore();
}

function drawItem(ctx: Ctx, it: Item, dy: number, inK: number, accent: string) {
  const y = it.y + dy;
  switch (it.kind) {
    case 'strip': rr(ctx, it.x, y, it.w, it.h, [STRIP_R, STRIP_R, 0, 0], C.white); text(ctx, it.text, it.x + TEXT_X, it.base + dy, FONT.strip, accent); break;   // .strip, .stripText
    case 'card': {
      rr(ctx, it.x, y, it.w, it.h, [0, 0, BODY_R, BODY_R], C.card); text(ctx, it.text, it.x + TEXT_X, it.base + dy, FONT.card, '#fff');   // .cardBody, .cardText
      const sh = it.shield;
      if (inK > 0) {                                                   // .shield svg, transform-origin center, scale(inK): .shieldFace + .white dot
        ctx.save(); ctx.translate(sh.x, sh.y + dy); scaleAbout(ctx, sh.w / 2, sh.h / 2, inK);
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill(path(shieldD(sh.w, sh.h)));
        ctx.beginPath(); ctx.arc(sh.w * SHIELD_DOT.x, sh.h * SHIELD_DOT.y, SHIELD_DOT.r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'area': rr(ctx, it.x, y, it.w, it.h, [0, 0, BODY_R, BODY_R], C.area); break;   // .area
    case 'bar': rr(ctx, it.x, y, it.w, it.h, it.h / 2, C.white); break;                    // .bar
    case 'button': break;
  }
}

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const f = panelFrame(t, v), P = PANEL, py = P.y + f.panelDy, L = P.line, H = HEAD;
  const pop = f.pop && t >= POP.t0 ? f.pop : null;
  drawCard(ctx, undefined, () => {
    drawPieces(ctx, f.pieces);                                                                    // .text / .textScript
    rr(ctx, P.x, py, P.w, P.h, P.r, C.border);                                                    // .panel
    ctx.save();
    ctx.beginPath(); ctx.roundRect(P.x + L, py + L, P.w - L * 2, P.h - L * 2, P.r - L); ctx.clip();      // .inner: clip-path inset(… round)
    ctx.fillStyle = C.bg; ctx.fillRect(P.x, py, P.w, P.h);                                        // .bg
    ctx.fillStyle = C.header; ctx.fillRect(P.x, py, P.w, P.head);                                 // .header
    ctx.save(); ctx.translate(P.x, py);                                                           // .headIcons: .white, .cross
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(H.cx, H.cy, H.cr, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(H.cx - H.cross, H.cy - H.cross); ctx.lineTo(H.cx + H.cross, H.cy + H.cross); ctx.moveTo(H.cx + H.cross, H.cy - H.cross); ctx.lineTo(H.cx - H.cross, H.cy + H.cross);
    ctx.strokeStyle = C.header; ctx.lineWidth = H.crossW; ctx.lineCap = 'round'; ctx.stroke();
    ctx.fillStyle = '#fff'; for (const dx of H.dots) { ctx.beginPath(); ctx.arc(dx, H.dotY, H.dotR, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    text(ctx, f.title, P.x + H.titleX, py + H.titleBase, FONT.title, '#fff');                     // .title
    for (const sec of f.secs) if (sec.show) for (const it of sec.items) drawItem(ctx, it, sec.dy, sec.shieldK, v.accent);
    for (const sec of f.secs) if (sec.show && sec.button && sec.inK > 0 && !(pop && pop.btn === sec.button))
      drawButton(ctx, sec.button, sec.dy, sec.inK, sec.button.w / 2, sec.button.h / 2, null);
    ctx.restore();
    if (pop) drawButton(ctx, pop.btn, pop.dy, pop.k, POP.ox, POP.oy, pop.glint);
  });
  drawBands(ctx, t + OFFSET, img);
  drawFooter(ctx, img);
};
