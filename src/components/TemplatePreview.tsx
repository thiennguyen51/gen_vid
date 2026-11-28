/* Clip building blocks on the split page: a screenshot / cover / end rendered with a chosen scene template.
   Inputs are passed by field name (step: label, headline, headline2, video, subs, screens · cover: chip, title, sub); a template
   uses the ones its config declares and its own defaults for the rest. */
import { useMemo } from 'react';
import type { Unit } from '../types';
import { CanvasStage, Fit, useClock, useSceneResources } from '../scenes/_kit/stage';
import { scenesOfKind, sceneById, tagOf } from '../scenes/_kit/registry';
import { accepts, defaultValues, durationOf, formatBox, posterOf, type SceneKind, type Values } from '../scenes/_kit/types';
import { subsToJSON } from '../scenes/_momo/video.layout';
import '../scenes/_kit/scenes.css';

export const TEMP_TITLE = 'Tiêu đề tạm';
export const firstTemplate = (kind: SceneKind) => scenesOfKind(kind)[0]?.id ?? null;
/** a whole step: its part of the recording (the template plays it first) and its screenshots (used when there is no clip) */
export const stepInputs = (g: Unit[], step: number, videoUrl: string | null): Values => ({
  label: `Bước ${step}`, headline: TEMP_TITLE, headline2: '',
  video: videoUrl ?? '',
  subs: JSON.stringify(subsToJSON(g.map(u => ({ a: u.a, b: u.b, end: u.end, tp: u.tp, post: u.post, pend: u.pend, hl: u.hl, pop: u.pop })))),
  screens: JSON.stringify(g.filter(u => u.thumbURL).map(u => ({ src: u.thumbURL, hl: formatBox(u.hl), pop: formatBox(u.pop) }))),
});
export const COVER_INPUTS: Values = { chip: '', title: TEMP_TITLE, sub: '' };
export const NO_INPUTS: Values = {};

/** size: only the templates of this frame (the current one is listed anyway) */
export function TemplateSelect({ kind, value, onChange, size }: { kind: SceneKind; value: string; onChange: (id: string) => void; size?: { w: number; h: number } }) {
  const list = scenesOfKind(kind).filter(s => !size || s.id === value || (s.width === size.w && s.height === size.h) || s.width === s.height);   // square: letterboxed in any frame
  return (
    <select className="sel tpl" value={value} onChange={e => onChange(e.target.value)} title="Đổi template">
      {list.map(s => <option key={s.id} value={s.id}>{s.title}{tagOf(s) ? ` · ${tagOf(s)}` : ''}</option>)}
    </select>
  );
}

/** Render (canvas) version of the template. Shows the last frame; click to play it once. Remount (key) on template change. */
export function TemplatePreview({ sceneId, inputs, caption }: { sceneId: string; inputs: Values; caption: string }) {
  const scene = sceneById(sceneId)!;
  const key = Object.entries(inputs).map(([k, v]) => `${k}=${v.length > 80 ? v.length + v.slice(-40) : v}`).join('|');
  const values = useMemo(() => {
    const v = defaultValues(scene.config);
    for (const k of Object.keys(v)) if (k in inputs && accepts(scene.config![k], inputs[k])) v[k] = inputs[k];
    return v;
  }, [scene, key]);   // `key` stands for `inputs`: cheap to compare even with long data URLs
  const res = useSceneResources(scene, values);
  const duration = durationOf(scene, values);
  const { t, setT, playing, setPlaying } = useClock(duration, false);
  const shown = playing || (t > 0 && t < duration) ? t : posterOf(scene, values);   // still: the scene's poster frame
  return (
    <div className="stpv" onClick={() => { setT(0); setPlaying(true); }} title="Bấm để phát">
      <Fit w={scene.width} h={scene.height}>
        <CanvasStage scene={scene} t={shown} values={values} images={res.images} videos={res.videos} ready={res.ready} />
      </Fit>
      {!playing && <span className="stpv-play"><svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg></span>}
      <div className="stpv-cap">{caption} · {playing ? `${t.toFixed(1)}s` : 'bấm để phát'}</div>
    </div>
  );
}
