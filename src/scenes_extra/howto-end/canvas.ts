/* Render (canvas) version of howto-end: the frame as a list of drawing ops, built from (t, values, picture sizes)
   by the builders below on the shared.ts geometry, then drawn op by op. The Design version (Scene.tsx +
   scene.module.css) renders the same geometry as JSX, element for element; each op names the CSS rule it mirrors, and
   each op kind does here what its CSS does there. */
import type { DrawFn, SceneImages, Values as KitValues } from '../../scenes/_kit/types';
import { layer } from '../../scenes/_kit/canvas';
import { IMAGE_FIELDS, type Values } from './config';
import {
  ILL, PANEL, SRC, WIDE, bandCellsAt, endAt, flightAt, illDx, panelD, rowsAt, sunburstX,
  type Line, type Sizes, howtoLook, LOGO, type HowtoLook,
} from './shared';

/* ---------- the op list ---------- */
/** 2D affine matrix (CSS matrix(a, b, c, d, e, f) / ctx.transform(a, b, c, d, e, f)) */
type M = [number, number, number, number, number, number];

type Op =
  /** <img> (object-fit: fill) at x, y, w, h — or, with s = [sx, sy, sw, sh], that part of the picture stretched into the box */
  | { k: 'img'; key: string; x: number; y: number; w: number; h: number; s?: [number, number, number, number]; n?: [number, number]; alpha?: number }
  /** div: background, border-radius, border (stroke drawn inside the box like box-sizing: border-box) */
  | { k: 'rect'; x: number; y: number; w: number; h: number; r?: number; fill?: string; stroke?: string; lw?: number; alpha?: number }
  /** svg <path> fill */
  | { k: 'path'; d: string; fill: string; alpha?: number }
  /** one line of text, y = baseline */
  | { k: 'text'; text: string; font: string; x: number; y: number; color: string; alpha?: number }
  /** div wrapping children: transform: matrix(m) (origin 0 0) → clip-path: path(clip) in its own coordinates → opacity */
  | { k: 'group'; ops: Op[]; m?: M; clip?: string; alpha?: number }
  /** backdrop-filter: blur() inside a path (the frosted rim of the popup card) */
  | { k: 'frost'; d: string; blur: number };

/* ---------- pictures ---------- */
/** <img object-fit: cover> as a cropped img op (the crop needs the natural size; nothing until it is known) */
function cover(key: string, size: Sizes, box: { x: number; y: number; w: number; h: number }, alpha = 1, anchorY = .5): Op | null {
  const n = size(key); if (!n) return null;
  const { x, y, w, h } = box;
  const k = Math.max(w / n.w, h / n.h), sw = w / k, sh = h / k;
  return { k: 'img', key, x, y, w, h, s: [(n.w - sw) / 2, (n.h - sh) * anchorY, sw, sh], n: [n.w, n.h], alpha };
}
const keep = (ops: (Op | null | false | undefined)[]) => ops.filter(Boolean) as Op[];

/* ---------- frame ---------- */
const bgOp: Op = { k: 'img', key: 'bg', x: 0, y: 0, w: 1920, h: 1080 };     // .bg

/** panel (grow fraction g) clipping its content, over the panel fill — .panel (clip-path: panelD(g)) > .panelFill */
const panelOp = (g: number, content: Op[], L: HowtoLook): Op =>
  ({ k: 'group', clip: panelD(g), ops: [{ k: 'rect', x: 0, y: PANEL.top, w: 1920, h: PANEL.bottom - PANEL.top, fill: L.panel }, ...content] });

/** the logo back over a recoloured background — .logo */
const logoOps = (L: HowtoLook, x = 0, y = 0): Op[] => (L.logo ? [{ k: 'img', key: 'logo', x: LOGO.x + x, y: LOGO.y + y, w: LOGO.w, h: LOGO.h }] : []);

/** .cell.solid / .cell.tex */
const bandOps = (tSrc: number, L: HowtoLook): Op[] =>
  bandCellsAt(tSrc).map(c => ({ k: 'rect', x: c.x, y: c.y, w: c.w, h: c.h, fill: c.solid ? L.solid : L.tex }));

/** illustration in the narrow panel — .ill (object-fit: cover) */
const illOp = (key: string, size: Sizes, g = 0) => cover(key, size, { x: ILL.x + illDx(g), y: ILL.y, w: ILL.w, h: ILL.h });
/** .wide (object-fit: cover) */
const wideOp = (key: string, size: Sizes) => cover(key, size, WIDE);

/** .text (.display / .sans) per run, then .wipe (clip-path) > .text.script */
function rowsOps(lines: Line[], t: number, S: number, L: HowtoLook, wipe?: { a: number; d: number }): Op[] {
  const out: Op[] = [];
  for (const r of rowsAt(lines, t, S, wipe, L.flash)) {
    for (const run of r.runs) out.push({ k: 'text', text: run.text, font: run.font, x: run.x, y: r.y, color: r.color });
    if (r.script.length) out.push({ k: 'group', clip: r.clip, ops: r.script.map(run => ({ k: 'text', text: run.text, font: run.font, x: run.x, y: r.y, color: L.script }) as Op) });
  }
  return out;
}

/* ---------- end: envelope + paper plane over the sunburst ---------- */
function sunburstOp(g: number): Op {
  return { k: 'img', key: 'sunburst', x: sunburstX(g), y: PANEL.top, w: 1757, h: 970 };
}
/** .plane, .envelope, .wing (clip-path) > .plane */
function flightOps(t: number, g: number, envKey: string, planeKey: string, size: Sizes): Op[] {
  const f = flightAt(t, g, size(envKey), size(planeKey)), out: Op[] = [];
  const plane: Op | null = f.plane ? { k: 'img', key: planeKey, ...f.plane } : null;
  if (plane) out.push(plane);
  if (f.env) {
    out.push({ k: 'img', key: envKey, ...f.env });
    if (plane) out.push({ k: 'group', clip: f.wing, ops: [plane] });
  }
  return out;
}

/* ---------- drawing the op list ---------- */
type Ctx = CanvasRenderingContext2D;
const paths = new Map<string, Path2D>();
const path = (d: string) => {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    if (paths.size > 400) paths.clear();
    paths.set(d, p);
  }
  return p;
};
type OpOf<K extends Op['k']> = Extract<Op, { k: K }>;

/** <img> (.bg, .phone …) / object-fit: cover (.ill, .wide) / .strip crop */
function drawImg(ctx: Ctx, op: OpOf<'img'>, a: number, img: SceneImages) {
  const im = img[op.key]; if (!im) return;
  ctx.save(); ctx.globalAlpha *= a;
  if (op.s) ctx.drawImage(im, op.s[0], op.s[1], op.s[2], op.s[3], op.x, op.y, op.w, op.h);
  else ctx.drawImage(im, op.x, op.y, op.w, op.h);
  ctx.restore();
}
/** background + border-radius + border inside the box (box-sizing: border-box) */
function drawRect(ctx: Ctx, op: OpOf<'rect'>, a: number) {
  ctx.save(); ctx.globalAlpha *= a;
  if (op.fill) { ctx.beginPath(); ctx.roundRect(op.x, op.y, op.w, op.h, op.r ?? 0); ctx.fillStyle = op.fill; ctx.fill(); }
  if (op.stroke) {
    const lw = op.lw ?? 1, r = Math.max(0, (op.r ?? 0) - lw / 2);
    ctx.beginPath(); ctx.roundRect(op.x + lw / 2, op.y + lw / 2, op.w - lw, op.h - lw, r);
    ctx.lineWidth = lw; ctx.strokeStyle = op.stroke; ctx.stroke();
  }
  ctx.restore();
}
/** full-frame layer: transform matrix (origin 0 0) → clip-path → opacity */
function drawGroup(ctx: Ctx, op: OpOf<'group'>, a: number, img: SceneImages, main: HTMLCanvasElement) {
  const body = (g: Ctx) => {
    if (op.clip) g.clip(path(op.clip));
    for (const o of op.ops) one(g, o, img, main);
  };
  ctx.save();
  if (op.m) ctx.transform(...op.m);
  if (a < 1) layer(ctx, a, body); else body(ctx);
  ctx.restore();
}

function one(ctx: Ctx, op: Op, img: SceneImages, main: HTMLCanvasElement) {
  const a = 'alpha' in op && op.alpha !== undefined ? op.alpha : 1;
  if (a <= 0) return;
  switch (op.k) {
    case 'img': drawImg(ctx, op, a, img); return;
    case 'rect': drawRect(ctx, op, a); return;
    case 'path':                                              // svg <path> fill (.stripes, .rim, .veil)
      ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = op.fill; ctx.fill(path(op.d)); ctx.restore(); return;
    case 'text':                                              // .text span, baseline at y (top = y − ascent)
      ctx.save(); ctx.globalAlpha *= a; ctx.font = op.font; ctx.fillStyle = op.color; ctx.fillText(op.text, op.x, op.y); ctx.restore(); return;
    case 'group': drawGroup(ctx, op, a, img, main); return;
    case 'frost': {                                           // .frost backdrop-filter: blur() of what is drawn so far (main canvas)
      const t = ctx.getTransform(), k = Math.hypot(t.a, t.b);
      ctx.save(); ctx.clip(path(op.d));
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = `blur(${op.blur * k}px)`; ctx.drawImage(main, 0, 0);
      ctx.restore(); return;
    }
  }
}

function drawOps(ctx: Ctx, ops: Op[], img: SceneImages) {
  const main = ctx.canvas;
  for (const o of ops) one(ctx, o, img, main);
}

type Build<V> = (t: number, v: V, size: Sizes) => Op[];

/** Render version: pictures come decoded in `images` under the same keys (fixed assets or image fields) */
function canvasDraw<V extends KitValues>(build: Build<V>, imageFields: (keyof V & string)[]): DrawFn<V> {
  return (ctx, t, img, v) => {
    const size: Sizes = k => {
      if (imageFields.includes(k) && !v[k]) return null;
      const im = img[k]; return im && im.naturalWidth ? { w: im.naturalWidth, h: im.naturalHeight } : null;
    };
    drawOps(ctx, build(t, v, size), img);
  };
}

/** the panel's ops for endAt's part */
function contentOps(t: number, e: ReturnType<typeof endAt>, size: Sizes, L: HowtoLook): (Op | null)[] {
  if (e.part === 'flight') return [sunburstOp(e.g), ...logoOps(L, sunburstX(e.g) - LOGO.x, PANEL.top + LOGO.sunY - LOGO.y), ...flightOps(t, e.g, 'envelope', 'plane', size)];
  if (e.part === 'team') return [wideOp('team', size)];
  return [illOp(e.ill, size, e.g)];
}

function endOps(t: number, v: Values, size: Sizes): Op[] {
  const e = endAt(t, v), L = howtoLook(v.theme);
  const content = contentOps(t, e, size, L);
  const ops: Op[] = [bgOp, ...logoOps(L), panelOp(e.g, keep(content), L), ...bandOps(t + SRC, L)];
  if (e.head) ops.push(...rowsOps(e.head.lines, t, e.head.S, L, e.head.wipe));
  return ops;
}

export const draw = canvasDraw<Values>(endOps, IMAGE_FIELDS);
