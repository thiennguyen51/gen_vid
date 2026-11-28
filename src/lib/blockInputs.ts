/* The inputs a block gets from its asset (not from the user): a cut clip gives a Clip block its file + start / end and
   a step block its screens, taps and highlights; a picture gives a step block one screen. Used by the timeline
   (App.blocksOf) and by Ask AI to know how long a planned block is (aiPlan.ts). */
import type { Asset, Unit, VideoSource } from '../types';
import { sceneById } from '../scenes/_kit/registry';
import type { SceneKind, Values } from '../scenes/_kit/types';
import { COVER_INPUTS, NO_INPUTS, TEMP_TITLE, stepInputs } from '../components/TemplatePreview';

export const clipSpan = (u: Unit[]) => ({ a: u[0].a, b: u[u.length - 1].end });
/** a step block with no clip: text only (the template hides the phone) */
export const NO_ASSET: Values = { headline: TEMP_TITLE, headline2: '', video: '', subs: '[]', screens: '[]' };

/** a: the block's asset · src: the recording a clip asset was cut from · stepNo: "Bước n" of a step block */
export function autoInputs(kind: SceneKind, sceneId: string, a: Asset | undefined, src: VideoSource | undefined, stepNo: number): Values {
  if (kind === 'clip')   // the cut clip, full frame: the file + its start / end in it
    return a?.kind === 'clip' && src ? { video: src.video.url, start: clipSpan(a.units).a.toFixed(3), end: clipSpan(a.units).b.toFixed(3) } : {};
  // cover: the temporary title for the clip's own covers (title / chip / sub); a banner keeps its own sample text
  if (kind !== 'step') return kind === 'cover' && sceneById(sceneId)?.config?.title ? COVER_INPUTS : NO_INPUTS;
  const label = `Bước ${stepNo}`;
  return a?.kind === 'clip' && src ? stepInputs(a.units, stepNo, src.video.url)
    : a?.kind === 'image' ? { ...NO_ASSET, label, screens: JSON.stringify([{ src: a.url, hl: '', pop: '' }]) }
    : { ...NO_ASSET, label };
}
