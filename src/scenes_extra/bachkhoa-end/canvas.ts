/* Render version of Scene.tsx — same pieces in the same order, numbers from shared.ts (CSS rules of scene.module.css named below). */
import type { DrawFn, SceneImages } from '../../scenes/_kit/types';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { BODY, BUTTONS, CARET, FONT, FOOTER, RIM, RIM_W, GLOW_D, GLOW_FILL, HL, PHONE, SCREEN, TEXT, TOP_LIGHT, endLook, endText, glowStops, phoneDy, screenLayout, type TRow } from './shared';

type Ctx = CanvasRenderingContext2D;
let glowPath: Path2D | null = null;
/** CSS radial-gradient(rx ry at cx cy, …) / (closest-side) in a box: unit circle scaled to the ellipse */
function ellipseFill(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, stops: readonly (readonly [number, string])[], area: [number, number, number, number]) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  stops.forEach(([u, c]) => g.addColorStop(u, c));
  ctx.fillStyle = g;
  const [x, y, w, h] = area; ctx.fillRect((x - cx) / rx, (y - cy) / ry, w / rx, h / ry);
  ctx.restore();
}

type Screen = ReturnType<typeof screenLayout>;

/** .rim, .body, .key, .bezel */
function drawPhone(ctx: Ctx, dy: number) {
  const P = PHONE;
  const rim = ctx.createLinearGradient(0, P.y + dy, 0, P.y + dy + P.h);           // .rim: linear-gradient(180deg, … px)
  RIM.forEach(([u, c]) => rim.addColorStop(u / P.h, c));
  ctx.beginPath(); ctx.roundRect(P.x, P.y + dy, P.w, P.h, P.r); ctx.fillStyle = rim; ctx.fill();
  const bw = P.w - RIM_W * 2, body = ctx.createLinearGradient(P.x + RIM_W, 0, P.x + RIM_W + bw, 0);   // .body: linear-gradient(90deg, …)
  BODY.forEach(([u, c]) => body.addColorStop(u, c));
  ctx.beginPath(); ctx.roundRect(P.x + RIM_W, P.y + RIM_W + dy, bw, P.h - RIM_W * 2, P.r - RIM_W); ctx.fillStyle = body; ctx.fill();
  ctx.fillStyle = '#3a3a3c';                                                   // .key
  for (const [x, y, w, h] of BUTTONS) { ctx.beginPath(); ctx.roundRect(x, y + dy, w, h, 2); ctx.fill(); }
  ctx.beginPath(); ctx.roundRect(P.x + P.rim, P.y + P.rim + dy, P.w - P.rim * 2, P.h - P.rim * 2, P.r - P.rim); ctx.fillStyle = '#000'; ctx.fill();   // .bezel
}

/** .screen (clipped to its rounded rect): .shot, .dim, .hl */
function drawScreen(ctx: Ctx, sc: Screen, im: HTMLImageElement | undefined, dy: number) {
  const S = SCREEN, sy = S.y + dy;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(S.x, sy, S.w, S.h, S.r); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(S.x, sy, S.w, S.h);   // .screen
  if (im) ctx.drawImage(im, S.x, sy, S.w, sc.h);                               // .shot
  if (sc.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${sc.dim})`; ctx.fillRect(S.x, sy, S.w, S.h); }   // .dim
  sc.hl.forEach(h => {                                                         // .hl
    if (!h || h.a <= 0 || !im) return;
    ctx.save(); ctx.globalAlpha = h.a;
    ctx.beginPath(); ctx.roundRect(h.x, h.y + dy, h.w, h.h, Math.min(h.h / 2, 30)); ctx.clip();
    ctx.drawImage(im, S.x, sy, S.w, sc.h);
    ctx.restore();
  });
  ctx.restore();
}

/** .hlLine: border 6px, box grown by half of it */
function drawHlLines(ctx: Ctx, sc: Screen, dy: number, accent: string) {
  sc.hl.forEach(h => {
    if (!h || h.a <= 0) return;
    ctx.save(); ctx.globalAlpha = h.a;
    ctx.beginPath(); ctx.roundRect(h.x, h.y + dy, h.w, h.h, Math.min(h.h / 2, 30));
    ctx.lineWidth = HL.line; ctx.strokeStyle = accent; ctx.stroke();
    ctx.restore();
  });
}

/** .word (.row: opacity, .pink: accent), .caret */
function drawRows(ctx: Ctx, rows: TRow[], img: SceneImages, accent: string) {
  ctx.font = FONT; ctx.letterSpacing = `${TEXT.ls}px`;
  for (const r of rows) {
    if (r.a <= 0) continue;
    ctx.save(); ctx.globalAlpha = r.a;
    for (const run of r.runs) { ctx.fillStyle = run.pink ? accent : r.color; ctx.fillText(run.shown, run.x, r.base + r.dy); }
    if (r.caret) {                                                             // .caret: band texture, 2 cells
      for (let k = 0; k < 2; k++) ctx.drawImage(img.bandTex, r.caret.x, r.base + r.dy - CARET.up + k * CARET.h / 2, CARET.w, CARET.h / 2);
    }
    ctx.restore();
  }
  ctx.letterSpacing = '0px';
}

/** Footer (Scene.tsx Footer): .logoEnd / .badgeEnd */
/** badge: the service badge picture (its input), drawn at the logo's height with its own width */
function drawFooter(ctx: Ctx, img: SceneImages, b: HTMLImageElement | null, at: keyof typeof FOOTER = 'end') {
  const f = FOOTER[at];
  ctx.drawImage(img.logo, f.logo.x, f.logo.y, f.logo.w, f.logo.h);
  if (b) ctx.drawImage(b, f.badge.x, f.badge.y, b.naturalWidth * f.badge.h / b.naturalHeight, f.badge.h);
}

export const draw: DrawFn<Values> = (ctx, t, img, values) => {
  const v = fromSet(values, SET);
  const rows = endText(t, v), dy = phoneDy(t), im = v.screen ? img.screen : undefined;
  const sc = screenLayout(t, v, im ? { w: im.naturalWidth, h: im.naturalHeight } : null);
  const G = GLOW_FILL;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1920, 1080);                     // .root

  ctx.save();
  glowPath ??= new Path2D(GLOW_D);
  ctx.clip(glowPath);                                                          // .glow: clip-path path(GLOW_D), radial-gradient
  const look = endLook(v.theme);
  ellipseFill(ctx, G.cx, G.cy, G.rx, G.ry, glowStops(look.glow), [0, 0, 1920, 1080]);
  drawPhone(ctx, dy);
  drawScreen(ctx, sc, im, dy);
  drawHlLines(ctx, sc, dy, v.accent);
  const L = TOP_LIGHT;                                                         // .topLight
  ellipseFill(ctx, L.cx, L.cy + dy, L.rx, L.ry, look.top, [L.cx - L.rx, L.cy + dy - L.ry, L.rx * 2, L.ry * 2]);
  ctx.restore();
  ctx.save(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke(glowPath); ctx.restore();   // .outlinePath

  drawRows(ctx, rows, img, v.accent);
  drawFooter(ctx, img, v.badge ? img.badge : null, 'end');
};
