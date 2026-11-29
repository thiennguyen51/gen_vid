/* "Làm tối nền": a template whose background is a video / photo can darken it (black at `dim` %, 0 = as it is) so the
   text and cards over it stand out on a light picture (a screen recording, a bright photo). The field, and the layer
   for both versions — drawn right after the background, before what goes over it. */
import { number } from './types';

export const dimField = () => number('Làm tối nền video / ảnh (cho chữ, card nổi hơn trên nền sáng)', 0, { min: 0, max: 70, step: 5, unit: '%' });
const alphaOf = (dim: string | undefined) => Math.min(70, Math.max(0, Number(dim) || 0)) / 100;

/** Render version: the w×h frame darkened */
export function drawDim(ctx: CanvasRenderingContext2D, dim: string | undefined, w: number, h: number) {
  const a = alphaOf(dim);
  if (!a) return;
  ctx.save(); ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.fillRect(0, 0, w, h); ctx.restore();
}
/** Design version: the same layer, a w×h box at the frame's top-left (after the background in the DOM) */
export function Dim({ dim, w, h }: { dim: string | undefined; w: number; h: number }) {
  const a = alphaOf(dim);
  return a ? <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, background: `rgba(0,0,0,${a})`, pointerEvents: 'none' }} /> : null;
}
