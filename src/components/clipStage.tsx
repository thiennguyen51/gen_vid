/* Playing a clip (the studio preview, the Render step): the blocks as timed segments with their values, one canvas
   per block, the audio track during playback. */
import { memo, useEffect, useRef } from 'react';
import { sceneById } from '../scenes/_kit/registry';
import { CanvasStage, useSceneResources } from '../scenes/_kit/stage';
import { accepts, defaultValues, durationOf, type RegisteredScene, type Values } from '../scenes/_kit/types';
import { FPS } from '../lib/exportVideo';
import { LEAVE_KEY } from '../scenes/_kit/leave';
import { fitsFrame, sharedOf, type AudioClip, type ClipBlock, type FrameId } from './ClipBuilder';

/** natural: the template's own length · speed: its playback speed · dur: its length on the timeline (natural / speed) */
export type Seg = { b: ClipBlock; scene: RegisteredScene; values: Values; inputs: Values; natural: number; speed: number; dur: number; start: number };

/** values of a block's template: defaults < `auto` < the user's edits < the clip-wide fields (+ its exit if switched on) */
export function valuesOf(b: ClipBlock, edits: Values, wide: Values): Values {
  const scene = sceneById(b.sceneId);
  if (!scene) return {};
  const inputs = { ...b.auto, ...edits, ...sharedOf(b.sceneId, wide) };
  const v = defaultValues(scene.config);
  for (const k of Object.keys(v)) if (k in inputs && accepts(scene.config![k], inputs[k])) v[k] = inputs[k];
  if (b.transition && scene.leave) v[LEAVE_KEY] = '1';   // its exit, switched on for this block
  return v;
}

/** values of a template from inputs, cached by content so the stages keep their resources while nothing changes */
export function useSegments(blocks: ClipBlock[], edits: Record<string, Values>, wide: Values): Seg[] {
  const cache = useRef(new Map<string, Values>());
  let start = 0;
  const used = new Set<string>();
  const segs = blocks.flatMap(b => {
    const scene = sceneById(b.sceneId);
    if (!scene) return [];
    const inputs = { ...b.auto, ...edits[b.key], ...sharedOf(b.sceneId, wide) };
    const v = valuesOf(b, edits[b.key] ?? {}, wide);
    const ck = b.sceneId + '\u0000' + JSON.stringify(v);
    used.add(ck);
    let values = cache.current.get(ck);
    if (!values) { values = v; cache.current.set(ck, values); }
    const natural = durationOf(scene, values), speed = b.speed ?? 1;
    const dur = Math.max(1 / FPS, Math.round(natural / speed * FPS) / FPS);
    const s = { b, scene, values, inputs, natural, speed, dur, start };
    start += dur;
    return [s];
  });
  for (const k of [...cache.current.keys()]) if (!used.has(k)) cache.current.delete(k);
  return segs;
}

/** the blocks that play in a frame (others are skipped), each with its start */
export const playable = (all: Seg[], frame: FrameId) => { let s0 = 0; return all.filter(g => fitsFrame(g.scene, frame)).map(g => { const x = { ...g, start: s0 }; s0 += g.dur; return x; }); };

/** one block's canvas, always mounted (resources stay loaded); only the block under the playhead is shown and redrawn */
export const SegStage = memo(function SegStage({ scene, values, t, active, frame }: { scene: RegisteredScene; values: Values; t: number; active: boolean; frame: { w: number; h: number } }) {
  const res = useSceneResources(scene, values);
  // another size (square): centred, as large as fits, black around — as exported
  const k = Math.min(frame.w / scene.width, frame.h / scene.height), boxed = scene.width !== frame.w || scene.height !== frame.h;
  return (
    <div className={'cb-stage' + (boxed ? ' boxed' : '')} style={{ visibility: active ? 'visible' : 'hidden' }}>
      <div style={boxed ? { position: 'absolute', left: (frame.w - scene.width * k) / 2, top: (frame.h - scene.height * k) / 2, transform: `scale(${k})`, transformOrigin: '0 0' } : undefined}>
        <CanvasStage scene={scene} t={t} values={values} images={res.images} videos={res.videos} ready={res.ready} />
      </div>
    </div>
  );
});

/** the audio track during preview: each item plays while the playhead is inside it, through a gain node (its volume,
    above 1 too — an <audio> element stops at 1) */
export function useAudioPlayback(audio: AudioClip[], t: number, playing: boolean) {
  const els = useRef(new Map<string, { el: HTMLAudioElement; gain: GainNode }>()), ctx = useRef<AudioContext | null>(null);
  useEffect(() => {   // one element per item; dropped with the item
    const m = els.current;
    for (const a of audio) if (!m.has(a.key) || m.get(a.key)!.el.dataset.src !== a.url) {
      m.get(a.key)?.el.pause();
      const ac = ctx.current ??= new AudioContext();
      const el = new Audio(a.url); el.preload = 'auto'; el.dataset.src = a.url;
      const gain = ac.createGain(); ac.createMediaElementSource(el).connect(gain).connect(ac.destination);
      m.set(a.key, { el, gain });
    }
    for (const [k, { el }] of m) if (!audio.some(a => a.key === k)) { el.pause(); m.delete(k); }
    for (const a of audio) { const x = m.get(a.key)!; x.gain.gain.value = a.volume; x.el.playbackRate = a.speed; x.el.preservesPitch = true; }
  }, [audio]);
  // refs reset too: StrictMode re-runs the effects on a fresh context (a closed one plays nothing)
  useEffect(() => () => { els.current.forEach(({ el }) => el.pause()); els.current.clear(); ctx.current?.close(); ctx.current = null; }, []);
  useEffect(() => { if (playing) ctx.current?.resume().catch(() => {}); }, [playing]);
  useEffect(() => {
    for (const a of audio) {
      const el = els.current.get(a.key)?.el; if (!el) continue;
      const inside = playing && t >= a.start && t < a.start + a.dur;
      const at = (t - a.start) * a.speed;   // in the file
      if (inside && el.paused) { el.currentTime = at; el.play().catch(() => {}); }
      else if (inside && Math.abs(el.currentTime - at) > .3) el.currentTime = at;   // drift / seek
      else if (!inside && !el.paused) el.pause();
    }
  }, [audio, t, playing]);
}
