/* Timing + fit of the Clip scenes (clip: ngang 1920×1080, clip-doc: dọc 1080×1920), shared by the Design and Render
   versions. The frame size is a parameter: the same code serves both frames. */
import type { Values } from './config';

export type Frame = { W: number; H: number };
export const NGANG: Frame = { W: 1920, H: 1080 }, DOC: Frame = { W: 1080, H: 1920 };
const num = (s: string, d: number) => { const n = parseFloat(s); return isFinite(n) ? n : d; };
/** the part of the video: start → end (s), at least 0.1 s */
export function rangeOf(v: Values) {
  const a = Math.max(0, num(v.start, 0)), b = num(v.end, a + 3);
  return { a, b: Math.max(a + .1, b) };
}
export const durationOf = (v: Values) => { const r = rangeOf(v); return r.b - r.a; };
/** source time of frame t (held on the last frame) */
export const videoTime = (v: Values, t: number) => { const r = rangeOf(v); return Math.min(r.b - 1 / 60, r.a + Math.max(0, t)); };
/** the video contained in the frame (vw × vh source size) */
export function fitBox(vw: number, vh: number, { W, H }: Frame) {
  const k = Math.min(W / vw, H / vh), w = vw * k, h = vh * k;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}
/** backdrop: the same frame covering the whole canvas, blurred and darkened */
export const BACK = { blur: 48, scale: 1.15, dim: .45 };
/** shown while there is no video: fills the frame, at the frame's standard size (1920×1080 / 1080×1920) */
export const placeholderOf = ({ W, H }: Frame) => `/momo/placeholder/clip_${W > H ? 'ngang' : 'doc'}.svg`;
