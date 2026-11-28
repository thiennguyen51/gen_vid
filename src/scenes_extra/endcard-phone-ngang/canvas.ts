/* Render (canvas) version, the ngang frame: draws the same display list as Scene.tsx (SVG). SVG <g opacity> → layer()
   (parts composited first), clip-path → clip(Path2D) in the group's coords, userSpaceOnUse gradients → canvas
   gradients. Colours, line widths and fonts are the node's own values; the Design takes the same ones from the
   scene.module.css rule the node names in `cls` (e.g. fill '#F78FBE' ↔ .bandOn, font 700 33 ↔ .rowName). */
import type { DrawFn, SceneImages } from '../_kit/types';
import { layer } from '../_kit/canvas';
import { buildScene, fontStr, type Fmt, type Node, type Paint } from './shared';
import type { Values } from './config';

type Ctx = CanvasRenderingContext2D;
const cache = new Map<string, Path2D>();
const P = (d: string) => {
  let p = cache.get(d);
  if (!p) {
    p = new Path2D(d);
    if (cache.size > 600) cache.clear();
    cache.set(d, p);
  }
  return p;
};

function paint(ctx: Ctx, p: Paint): string | CanvasGradient {
  if (typeof p === 'string') return p;
  const gr = 'lin' in p ? ctx.createLinearGradient(...p.lin) : ctx.createRadialGradient(p.rad[0], p.rad[1], 0, p.rad[0], p.rad[1], p.rad[2]);
  for (const [o, c] of p.stops) gr.addColorStop(o, c);
  return gr;
}

type NodeOf<K extends Node['t']> = Extract<Node, { t: K }>;

function drawGroup(ctx: Ctx, n: NodeOf<'g'>, img: SceneImages) {
  const body = (c: Ctx) => {
    if (n.m) c.transform(...n.m);
    if (n.clip) c.clip(P(n.clip));
    drawNodes(c, n.kids, img);
  };
  if ((n.a ?? 1) < 1) layer(ctx, n.a ?? 1, body);
  else { ctx.save(); body(ctx); ctx.restore(); }
}

function drawPath(ctx: Ctx, n: NodeOf<'path'>) {
  const p = P(n.d);
  if (n.blend) { ctx.save(); ctx.globalCompositeOperation = n.blend; }   // .glow mix-blend-mode
  if (n.fill) { ctx.fillStyle = paint(ctx, n.fill); ctx.fill(p); }
  if (n.stroke) {
    ctx.strokeStyle = paint(ctx, n.stroke); ctx.lineWidth = n.lw ?? 1;
    ctx.lineCap = n.cap ?? 'butt'; ctx.lineJoin = n.join ?? 'miter'; ctx.stroke(p);
  }
  if (n.blend) ctx.restore();
}

/** font / fill ↔ the `cls` rule (fitted size ↔ its --size) */
function drawText(ctx: Ctx, n: NodeOf<'text'>) {
  ctx.font = fontStr(n.font.fam, n.font.size, n.font.weight); ctx.fillStyle = paint(ctx, n.fill);
  ctx.fillText(n.s, n.x, n.y);
}

function drawImg(ctx: Ctx, n: NodeOf<'img'>, img: SceneImages) {
  const im = img[n.key];
  if (!im) return;
  if (n.src) ctx.drawImage(im, ...n.src, n.x, n.y, n.w, n.h);
  else ctx.drawImage(im, n.x, n.y, n.w, n.h);
}

function drawNodes(ctx: Ctx, nodes: Node[], img: SceneImages) {
  for (const n of nodes) {
    switch (n.t) {
      case 'g': drawGroup(ctx, n, img); break;
      case 'path': drawPath(ctx, n); break;
      case 'text': drawText(ctx, n); break;
      case 'img': drawImg(ctx, n, img); break;
    }
  }
}

function drawEndCard(fmt: Fmt, ctx: Ctx, t: number, img: SceneImages, v: Values) {
  const f = img.footer;
  drawNodes(ctx, buildScene(fmt, v, t, v.footer && f ? { w: f.naturalWidth, h: f.naturalHeight } : null, v.logo), img);
}

export const draw: DrawFn<Values> = (ctx, t, img, v) => drawEndCard('ngang', ctx, t, img, v);
