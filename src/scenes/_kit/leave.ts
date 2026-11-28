/* Scene exit for templates without their own (SceneDef.leave), the same in both versions — the canvas draw is wrapped
   in the registry (leaveDraw), the Design version in DomStage (leaveDom):
   'text'  the last 0.75 s: the text rows leave as a step's (rowOut of _momo/motion: fade + rise 0.4 × size in 0.3 s,
           the top rows first, up to 0.15 s apart), then the frame dips to black over the last 0.35 s
   'fade'  the frame dips to black over the last 0.5 s
   Inside the scene's own length: the exit plays over its still end. Off unless the block switches it on (LEAVE_KEY). */
import { eIn, eIO, ph } from './anim';
import { durationOf, type DrawFn, type SceneDef, type Values } from './types';

export type Leave = 'text' | 'fade';
/** the exit plays only when switched on for the block (off by default): this reserved key of the values = '1' */
export const LEAVE_KEY = '__leave';
export const leaveOn = (v: unknown) => (v as Record<string, string> | null)?.[LEAVE_KEY] === '1';
/** values with the exit switched on / off */
export const withLeave = <V extends Record<string, string>>(v: V, on: boolean): V => on ? { ...v, [LEAVE_KEY]: '1' } : v;
export const LEAVE_D: Record<Leave, number> = { text: .75, fade: .5 };
const BLACK = .35;   // the dip of 'text', at its end

/** seconds into the exit (≤ 0: not leaving yet) */
export const leaveT = (leave: Leave, t: number, dur: number) => t - (dur - LEAVE_D[leave]);
/** opacity of the black over the frame */
export const leaveBlack = (leave: Leave, tOut: number) =>
  tOut <= 0 ? 0 : leave === 'fade' ? eIO(ph(tOut, 0, LEAVE_D.fade)) : eIO(ph(tOut, LEAVE_D.text - BLACK, BLACK));
/** a text row whose baseline is at y (px of the frame, height H) leaving: 0 → 1 (gone) */
export const textOut = (tOut: number, y: number, H: number) => tOut <= 0 ? 0 : eIn(ph(tOut, Math.max(0, Math.min(1, y / H)) * .15, .3));

/** the canvas version with the exit: text drawn while leaving is faded / raised by its row, then the black on top */
export function leaveDraw<V>(def: SceneDef<V>): DrawFn<V> | null | undefined {
  const draw = def.draw, leave = def.leave;
  if (!draw || !leave) return draw;
  const W = def.width, H = def.height;
  return (ctx, t, img, v, vid) => {
    const tOut = leaveOn(v) ? leaveT(leave, t, durationOf(def as unknown as SceneDef, v as unknown as Values)) : 0;
    if (tOut <= 0) return draw(ctx, t, img, v, vid);
    const P = CanvasRenderingContext2D.prototype, fill = P.fillText, stroke = P.strokeText;
    if (leave === 'text') {
      // any frame-sized canvas (the scene's or one of its layers): text by text, by the row its baseline is on
      const wrap = (orig: typeof fill) => function (this: CanvasRenderingContext2D, ...a: Parameters<typeof fill>) {
        if (this.canvas.width !== W || this.canvas.height !== H) return orig.apply(this, a);
        const T = this.getTransform(), o = textOut(tOut, T.b * a[1] + T.d * a[2] + T.f, H);
        if (o >= 1) return;
        const size = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? '0') * Math.hypot(T.a, T.b);
        this.save();
        this.globalAlpha *= 1 - o;
        this.setTransform(new DOMMatrix().translate(0, -o * size * .4).multiply(T));
        orig.apply(this, a);
        this.restore();
      };
      P.fillText = wrap(fill); P.strokeText = wrap(stroke);
    }
    try { draw(ctx, t, img, v, vid); } finally { P.fillText = fill; P.strokeText = stroke; }
    const k = leaveBlack(leave, tOut);
    if (k > 0) {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = k; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
    }
  };
}

/** the Design version's text while leaving: every element holding text is raised / faded by the row it sits on
    (its own inline opacity is kept in data-leave and multiplied); back to normal before the exit */
export function leaveDom(root: HTMLElement | null, tOut: number, H: number) {
  if (!root) return;
  const els = [...root.querySelectorAll<HTMLElement>('*')].filter(el => !el.classList.contains('sc-leave') && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent?.trim()));
  const box = root.getBoundingClientRect(), k = box.height / H || 1;
  for (const el of els) {
    if (tOut <= 0) {
      if (el.dataset.leave != null) { el.style.translate = ''; el.style.opacity = el.dataset.leave; delete el.dataset.leave; }
      continue;
    }
    if (el.dataset.leave == null) el.dataset.leave = el.style.opacity;
    el.style.translate = '';
    const r = el.getBoundingClientRect(), o = textOut(tOut, (r.top - box.top + r.height * .8) / k, H);
    el.style.translate = `0 ${-o * parseFloat(getComputedStyle(el).fontSize) * .4}px`;
    el.style.opacity = String((el.dataset.leave ? parseFloat(el.dataset.leave) : 1) * (1 - o));
  }
}
