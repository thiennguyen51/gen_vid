/* What the phone shows (clip → pictures → nothing), the text and the timeline — used by Scene.tsx, canvas.ts and the duration. */
import { parseBox, parseImages } from '../_kit/types';
import { STEP_OUT, hlStart, stepRows } from '../_momo/step.layout';
import { HEAD_SWAP, plan, type Shot } from '../_momo/multi.layout';
import { parseSubs, videoPlan } from '../_momo/video.layout';
import type { Values } from './config';

type Size = { w: number; h: number } | null;
const DEF = { w: 1206, h: 2622 };   // timeline does not depend on the picture / video size

/** clip first, then the pictures; neither → no phone */
export function sourceOf(v: Values) {
  const subs = v.video ? parseSubs(v.subs) : [];
  if (subs.length) return { mode: 'video' as const, subs, items: [] };
  const items = parseImages(v.screens);
  return { mode: items.length ? 'shots' as const : 'none' as const, subs, items };
}
export type Source = ReturnType<typeof sourceOf>;

export function textOf(v: Values) {
  const rows = stepRows(v.label, v.headline), second = v.headline2.trim() ? stepRows('', v.headline2) : null;
  // reading time of headline 2 once it starts to come in (legacy _headRead)
  const read = second ? HEAD_SWAP + (second.length - 1) * .09 + .9 + .5 + Math.min(.7, v.headline2.length * .012) : 0;
  return { rows, label: rows.filter(r => r.fam === 'S'), head: rows.filter(r => r.fam === 'D'), second, read, hl0: hlStart(rows, v.headline) };
}
export type Text = ReturnType<typeof textOf>;

/** headline 2 comes with the 2nd screen that has a highlight */
const swapIdx = (T: Text, hls: unknown[]) => { const k = hls.map((h, i) => h ? i : -1).filter(i => i >= 0); return T.second && k.length > 1 ? k[1] : null; };

export const videoPlanOf = (S: Source, T: Text, size: Size) =>
  S.mode === 'video' ? videoPlan(S.subs, size?.w ?? DEF.w, size?.h ?? DEF.h, T.hl0, swapIdx(T, S.subs.map(s => s.hl)), T.read) : null;

/** screens with a picture size (`size(i)` null while that picture loads → null) */
export function shotsOf(S: Source, size: (i: number) => Size): Shot[] | null {
  if (S.mode !== 'shots') return null;
  const out: Shot[] = [];
  for (let i = 0; i < S.items.length; i++) {
    const s = size(i); if (!s) return null;
    out.push({ hl: parseBox(S.items[i].hl), pop: parseBox(S.items[i].pop), w: s.w, h: s.h });
  }
  return out;
}
export const shotsPlanOf = (T: Text, shots: Shot[] | null) => shots && shots.length ? plan(shots, T.hl0, swapIdx(T, shots.map(s => s.hl))) : null;

/** no phone: the text comes in and is read */
const textOnly = (T: Text) => Math.max(3, T.hl0 + 1);

/** the step's content (text, phone, taps); then STEP_OUT to leave */
export function bodyOf(v: Values) {
  const S = sourceOf(v), T = textOf(v);
  if (S.mode === 'video') return videoPlanOf(S, T, null)!.dur;
  if (S.mode === 'shots') return shotsPlanOf(T, shotsOf(S, () => DEF))!.dur;
  return textOnly(T);
}

export const durationOf = (v: Values) => bodyOf(v) + STEP_OUT;
