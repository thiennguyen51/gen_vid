/* Canvas port of Scene.tsx + scene.module.css (same pieces, same order; the CSS rule each piece mirrors is named next to
   it). */
import type { DrawFn } from '../../scenes/_kit/types';
import { mix } from '../../scenes/_kit/anim';
import { stripes } from '../../scenes/_momo/cover.canvas';
import { drawFit } from '../../scenes/_kit/canvas';
import { CHIP, IN, IN_FILL, chipW, introLook, exitS, fontStr, introPath, introRows, openS, rowColor, rowDy, scriptFont, scriptK, typedN, type IRow, type Run, type Seg } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';

const paths = new Map<string, Path2D>();
const path = (d: string) => {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    if (paths.size > 100) paths.clear();
    paths.set(d, p);
  }
  return p;
};
type Ctx = CanvasRenderingContext2D;
/** a run of text at its baseline (.run) */
function fillRun(ctx: Ctx, r: Run) {
  ctx.font = fontStr(r.f, r.size, r.weight); ctx.fillStyle = r.color; ctx.fillText(r.text, r.x, r.base);
}

/** chip (row 0: typed letter by letter, the box growing with the text) and its white word */
function drawChip(ctx: Ctx, t: number, r: IRow, g: Seg, chip: string) {
  const T = IN.text;
  const typed = r.i ? g.text : g.text.slice(0, typedN(t, g.text.length)), h = T.chip.h * T.size, y = r.base - T.chip.up * T.size, st = CHIP.st(h), w = chipW(typed);
  ctx.save(); ctx.beginPath(); ctx.roundRect(g.x, y, w, h, st.radius); ctx.clip();          // .chip
  ctx.fillStyle = chip; ctx.fillRect(g.x, y, w, h); stripes(ctx, g.x, y, w, h, st, mix(chip, '#000000', .15));   // --chip / --chipStripe
  ctx.restore();
  fillRun(ctx, { x: g.x + T.chip.pad * T.size, base: r.base, text: typed, f: T.f, size: T.size, weight: T.w, color: '#ffffff' });   // .run.chipText
}
/** script word, written left → right */
function drawScript(ctx: Ctx, t: number, r: IRow, g: Seg, base: number, color: string) {
  const S = IN.script.size;
  ctx.save(); ctx.beginPath(); ctx.rect(g.x - 12, base - S * 1.2, (g.w + 24) * scriptK(t, r.i), S * 1.8); ctx.clip();   // .write
  ctx.font = scriptFont(S); ctx.fillStyle = color; ctx.fillText(g.text, g.x, base);                     // .script
  ctx.restore();
}
/** the rows: chips, script words, plain runs */
function drawRows(ctx: Ctx, t: number, rows: IRow[], v: Values, L: ReturnType<typeof introLook>) {
  const T = IN.text;
  for (const r of rows) for (const g of r.segs) {
    const c = rowColor(t, r.i, v.ink, L.flash), base = r.base + rowDy(t, r.i);
    if (!c) continue;
    if (g.kind === 'chip') drawChip(ctx, t, r, g, v.chip);
    else if (g.kind === 'script') drawScript(ctx, t, r, g, base, L.script);
    else fillRun(ctx, { x: g.x, base, text: g.text, f: T.f, size: T.size, weight: T.w, color: c });   // .run
  }
}

export const draw: DrawFn<Values> = (ctx, t, img, values) => {
  const v = fromSet(values, SET);
  const rows = introRows(v.headline), es = exitS(t), B = IN.box, L = introLook(v.theme);
  ctx.fillStyle = L.bg; ctx.fillRect(0, 0, IN.W, IN.H);     // .root
  ctx.save();
  ctx.translate(IN.W / 2, IN.cy); ctx.scale(es, es); ctx.translate(-IN.W / 2, -IN.cy);     // .card: exit scale about its transform-origin
  ctx.clip(path(introPath(openS(t))));                                                    // .clip
  const fill = v.fill === IN_FILL ? img.fillSet ?? img.fill : img.fill;                   // the default gradient: in the colour set
  if (v.fill && fill) ctx.drawImage(fill, B.x, B.y, B.w, B.h);                             // .fill
  drawRows(ctx, t, rows, v, L);
  ctx.restore();
  if (v.camp && img.camp) drawFit(ctx, img.camp, IN.camp.x, IN.camp.y, IN.camp.w, IN.camp.h);     // .camp
  if (v.logo && img.logo) ctx.drawImage(img.logo, IN.logo.x, IN.logo.y, IN.logo.w, IN.logo.h);     // .logo
};
