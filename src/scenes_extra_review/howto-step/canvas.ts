/* Render (canvas) version of howto-step: the frame as a list of drawing ops, built from (t, values, picture sizes)
   by the builders below on the shared.ts geometry, then drawn op by op. The Design version (Scene.tsx +
   scene.module.css) renders the same geometry as JSX, element for element; each op names the CSS rule it mirrors, and
   each op kind does here what its CSS does there. */
import type { DrawFn, SceneImages, Values as KitValues } from '../_kit/types';
import { layer } from '../_kit/canvas';
import { IMAGE_FIELDS, type Values } from './config';
import {
  BAND, CARD, CHIP, PANEL, PANEL_FILL, PHONE, SCREEN_D, SCRIPT, SRC, bandCellsAt, cardAt, chipAt, fontOf, panelD,
  phoneAt, rowsAt, stepAt, stripsAt, sunburstX, veilFill, type CardRow, type ChipBlock, type Line, type M, type Sizes,
} from './shared';

/* ---------- the op list ---------- */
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

const keep = (ops: (Op | null | false | undefined)[]) => ops.filter(Boolean) as Op[];

/* ---------- frame ---------- */
const bgOp: Op = { k: 'img', key: 'bg', x: 0, y: 0, w: 1920, h: 1080 };     // .bg

/** panel (grow fraction g) clipping its content, over the panel fill — .panel (clip-path: panelD(g)) > .panelFill */
const panelOp = (g: number, content: Op[]): Op =>
  ({ k: 'group', clip: panelD(g), ops: [{ k: 'rect', x: 0, y: PANEL.top, w: 1920, h: PANEL.bottom - PANEL.top, fill: PANEL_FILL }, ...content] });

/** .cell.solid / .cell.tex */
const bandOps = (tSrc: number): Op[] =>
  bandCellsAt(tSrc).map(c => ({ k: 'rect', x: c.x, y: c.y, w: c.w, h: c.h, fill: c.solid ? BAND.solid : BAND.tex }));

/** .text (.display / .sans) per run, then .wipe (clip-path) > .text.script */
function rowsOps(lines: Line[], t: number, S: number, wipe?: { a: number; d: number }): Op[] {
  const out: Op[] = [];
  for (const r of rowsAt(lines, t, S, wipe)) {
    for (const run of r.runs) out.push({ k: 'text', text: run.text, font: run.font, x: run.x, y: r.y, color: r.color });
    if (r.script.length) out.push({ k: 'group', clip: r.clip, ops: r.script.map(run => ({ k: 'text', text: run.text, font: run.font, x: run.x, y: r.y, color: SCRIPT }) as Op) });
  }
  return out;
}

/** .chipOpen > (.chipShape > .chip + .stripes) + .text.chipText; then the description rows */
function chipOps(b: ChipBlock, t: number, S: number, rise: boolean): Op[] {
  const out: Op[] = [], c = chipAt(b, t, S, rise);
  if (c) {
    out.push({ k: 'group', clip: c.open, ops: [
      { k: 'group', clip: c.shape, ops: [
        { k: 'rect', x: c.x, y: c.top, w: c.w, h: c.h, fill: CHIP.base },
        { k: 'path', d: c.stripes, fill: CHIP.stripe },
      ] },
      { k: 'text', text: c.text, font: c.font, x: c.tx, y: c.base, color: '#FFFFFF' },
    ] });
  }
  return out.concat(rowsOps(b.rows, t, S));
}

/* ---------- step: hand + phone with the screenshot in perspective ---------- */
/** .strip (overflow: hidden) > img */
function screenOps(key: string, size: Sizes): Op[] {
  const n = size(key); if (!n) return [];
  return stripsAt(n).map(r => ({ k: 'img', key, x: r.x, y: r.y, w: r.w, h: r.h, s: r.s, n: [n.w, n.h] }));
}
function cardOps(card: ReturnType<typeof cardAt>): Op[] {
  const C = CARD, { h, rim } = card;
  const out: Op[] = [
    { k: 'frost', d: rim, blur: 8 },                                                          // .frost
    { k: 'path', d: rim, fill: 'rgba(255,255,255,.42)' },                                     // .rim
    { k: 'rect', x: C.x, y: C.top, w: C.w, h, r: C.r, fill: '#FFFFFF' },                      // .card
    { k: 'rect', x: C.x + 8, y: C.top + 8, w: C.w - 16, h: h - 16, r: 14, fill: '#F4F3F8' },  // .cardGroup
  ];
  for (const r of card.rows) {
    out.push({ k: 'rect', x: C.row.x, y: r.y, w: C.row.w, h: r.h, r: C.row.r, fill: r.pressed ? C.pressed : '#FFFFFF' });   // .cardRow(.pressed)
    out.push({ k: 'text', text: r.title, font: fontS(C.title.size, C.title.weight), x: C.row.tx, y: r.y + C.row.title, color: C.title.color });   // .cardTitle
    r.desc.forEach((d, j) => out.push({ k: 'text', text: d, font: fontS(C.desc.size, C.desc.weight), x: C.row.tx, y: r.y + C.row.desc0 + j * C.row.descPitch, color: C.desc.color }));   // .cardDesc
    const rad = C.radio;
    out.push({ k: 'rect', x: rad.cx - rad.r, y: r.cy - rad.r, w: rad.r * 2, h: rad.r * 2, r: rad.r, stroke: r.on ? C.on : C.title.color, lw: rad.lw });   // .radio(.on)
    if (r.on) out.push({ k: 'rect', x: rad.cx - 8, y: r.cy - 8, w: 16, h: 16, r: 8, fill: C.on });   // .dot
  }
  return out;
}
const fontS = (size: number, weight: number) => fontOf('S', size, weight);
/** .cam (transform) > (.screen (clip-path) > .strip… + .veil) + .phone; .popup (transform) > card; .ripple; .finger */
function phoneOps(t: number, screenKey: string, size: Sizes, rows: CardRow[], tap: { u: number; v: number } | null): Op[] {
  const p = phoneAt(t, rows, tap);
  const out: Op[] = [{ k: 'group', m: p.cam, ops: keep([
    { k: 'group', clip: SCREEN_D, ops: [...screenOps(screenKey, size), ...(p.veil > 0 ? [{ k: 'path', d: SCREEN_D, fill: veilFill(p.veil) } as Op] : [])] },
    { k: 'img', key: 'phone', x: PHONE.art.x, y: PHONE.art.y, w: PHONE.art.w, h: PHONE.art.h },
  ]) }];
  if (p.popup) out.push({ k: 'group', m: p.popup.m, alpha: p.popup.alpha, ops: cardOps(p.popup) });
  if (p.ripple) { const r = p.ripple; out.push({ k: 'rect', x: r.x, y: r.y, w: r.r * 2, h: r.r * 2, r: r.r, fill: r.fill, stroke: r.stroke, lw: 3 }); }
  if (p.finger) out.push({ k: 'img', key: 'finger', x: p.finger.x, y: p.finger.y, w: 195, h: 333 });   // .finger
  return out;
}

function sunburstOp(g: number): Op {
  return { k: 'img', key: 'sunburst', x: sunburstX(g), y: PANEL.top, w: 1757, h: 970 };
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

function stepOps(t: number, v: Values, size: Sizes): Op[] {
  const s = stepAt(v, size);
  return [
    bgOp,
    panelOp(0, [sunburstOp(0), ...phoneOps(t, s.screen, size, s.rows, s.tap)]),
    ...bandOps(t + SRC),
    ...chipOps(s.chip, t, 0, true),
  ];
}

export const draw = canvasDraw<Values>(stepOps, IMAGE_FIELDS);
