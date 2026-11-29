/* One template of the Template tab, as a thumbnail: drawn on canvas at its poster frame with its own sample inputs
   (+ the clip's logo / colour set). Its canvas mounts only near the visible part of the list (unmounts far away);
   only the active (playing) tile runs a clock — it plays its animation from the start, in a loop, and stops once it
   scrolls far away. Memoized: the studio re-renders on every frame of the main preview, the tiles do not.
   Every tile is exactly the frame's size (no square template is listed). Click / Enter / Space: DetailPanel decides
   (play · swap the selected scene's template when in the same section) ·
   "+" button / double-click / drag: add.
   ScenePoster: the same poster frame as a small still picture (the preset gallery) — drawn once per template offscreen,
   one at a time, when it comes near the visible part; no canvas stays mounted, nothing plays. */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CanvasStage, Fit, loadSceneResources, useClock, useSceneResources } from '../scenes/_kit/stage';
import { defaultValues, durationOf, posterOf, type RegisteredScene, type SceneKind, type Values } from '../scenes/_kit/types';
import { TEMPLATE_MIME, sharedOf } from './ClipBuilder';

/** tallest a tile's picture gets (portrait templates keep their ratio, centred) */
const MAX_H = 360;

/** true while the element is within `margin` of the visible part of its scrolling panel */
export function useNear<T extends Element>(margin = '200px') {
  const ref = useRef<T>(null), [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver(es => setNear(es[es.length - 1].isIntersecting), { root: el.closest('.st-panel-b'), rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, near] as const;
}

/** the canvas of a tile: still at the poster frame, or playing from 0 in a loop (clock starts once its resources are in).
    Memoized on (scene, values, play) — all stable between frames — so a parent re-render does not redraw the canvas. */
const ThumbStage = memo(function ThumbStage({ scene, values, play }: { scene: RegisteredScene; values: Values; play: boolean }) {
  const res = useSceneResources(scene, values), dur = durationOf(scene, values);
  const { t, setT, setPlaying } = useClock(dur, true);
  const run = play && res.ready;
  // before paint: a replay never shows the frame where the previous run stopped
  useLayoutEffect(() => { setT(0); setPlaying(run); }, [run]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Fit w={scene.width} h={scene.height}>
        <CanvasStage scene={scene} t={run ? t : posterOf(scene, values)} values={values} images={res.images} videos={res.videos} ready={res.ready} />
      </Fit>
      {play && <i className="tt-bar"><i style={{ width: `${run ? Math.min(100, (t / dur) * 100) : 0}%` }} /></i>}
    </>
  );
});

const PLAY = <svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg>;
const PAUSE = <svg viewBox="0 0 24 24" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>;

type Props = {
  scene: RegisteredScene;
  kind: SceneKind;
  /** clip-wide values (theme, logo…) — keep it referentially stable (memo) */
  wide: Values;
  playing: boolean;
  /** the selected scene's template */
  using: boolean;
  /** …and the AI chose it */
  ai: boolean;
  /** picked for the selected scene, waiting for "Áp dụng" */
  picked: boolean;
  /** a click picks it for the selected scene (same section) */
  swap: boolean;
  /** in another section than the selected scene's (a click only plays it) */
  other: boolean;
  /** click / Enter / Space; stable callbacks, keyed by kind + id */
  onPick: (kind: SceneKind, id: string) => void;
  onAdd: (kind: SceneKind, id: string) => void;
  /** the playing tile scrolled far away */
  onStop: (kind: SceneKind, id: string) => void;
};

export const TemplateThumb = memo(function TemplateThumb(p: Props) {
  const { scene, kind } = p;
  const raw = { ...defaultValues(scene.config), ...sharedOf(scene.id, p.wide) }, key = JSON.stringify(raw);
  const values = useMemo(() => raw, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [ref, near] = useNear<HTMLDivElement>();
  useEffect(() => { if (!near && p.playing) p.onStop(kind, scene.id); }, [near, p.playing]);   // eslint-disable-line react-hooks/exhaustive-deps
  const desc = scene.description?.split('. ')[0];
  const title = scene.title + (desc ? ` — ${desc}` : '') + '\n'
    + (p.playing ? 'Bấm để dừng' : 'Bấm để xem hiệu ứng') + (p.swap && !p.using ? ' + chọn cho scene đang chọn (rồi bấm Áp dụng)' : '')
    + '\nNút + / bấm đúp / kéo vào timeline: thêm scene mới';
  const add = () => p.onAdd(kind, scene.id);
  return (
    <div ref={ref} draggable title={title}
      className={'tt' + (p.playing ? ' tt-on' : '') + (p.using ? ' tt-use' : '') + (p.picked ? ' tt-pick' : '') + (p.other ? ' tt-other' : '')}
      onDoubleClick={add}
      onDragStart={e => { e.dataTransfer.setData(TEMPLATE_MIME, `${kind}|${scene.id}`); e.dataTransfer.effectAllowed = 'copy'; }}>
      <div className="tt-b" role="button" tabIndex={0} aria-pressed={p.playing}
        aria-label={scene.title + (p.playing ? ' — đang chạy hiệu ứng' : '')}
        onClick={e => { if (e.detail < 2) p.onPick(kind, scene.id); }}   // the 2nd click of a double-click: the dblclick handles it
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) p.onPick(kind, scene.id); } }}>
        <div className="tt-pv" style={{ width: `min(100%, ${Math.round(MAX_H * scene.width / scene.height)}px)` }}>
          {near
            ? <ThumbStage scene={scene} values={values} play={p.playing} />
            : <div className="sc-fit tt-ph" style={{ aspectRatio: `${scene.width} / ${scene.height}` }} />}
          <span className="tt-play" aria-hidden>{p.playing ? PAUSE : PLAY}</span>
        </div>
        <div className="tt-i">
          <b>{scene.title}</b>
          {scene.isNew && <em className="tag-new">New</em>}
          {p.ai && <span className="sc-ai"><b>AI</b></span>}
          {p.using && <em className="tt-using">đang dùng</em>}
          {p.picked && <em className="tt-picked">đã chọn</em>}
        </div>
      </div>
      <button type="button" className="tt-add" title="Thêm vào timeline (scene mới)" aria-label={`Thêm ${scene.title} vào timeline`}
        onClick={e => { e.stopPropagation(); add(); }} onDoubleClick={e => e.stopPropagation()}>+</button>
    </div>
  );
});

/* ---------- a still poster (preset gallery) ---------- */
/** width of a poster picture (px): ~2× its size on the card */
const POSTER_W = 320;
const posters = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();
/** the template at its poster frame with its own sample inputs, as a small JPEG data URL — cached; drawn one at a time */
function posterURL(scene: RegisteredScene): Promise<string> {
  let p = posters.get(scene.id);
  if (!p) {
    p = queue.then(async () => {
      const values = defaultValues(scene.config), res = await loadSceneResources(scene, values);
      try {
        const t = posterOf(scene, values);
        await Promise.all(Object.values(res.videos).map(v => new Promise<void>(ok => {
          const done = () => ok(); v.addEventListener('seeked', done, { once: true }); setTimeout(done, 800); v.currentTime = t;
        })));
        const big = document.createElement('canvas'); big.width = scene.width; big.height = scene.height;
        const ctx = big.getContext('2d')!;
        ctx.save(); scene.draw!(ctx, t, res.images, values, res.videos); ctx.restore();
        const small = document.createElement('canvas'), k = POSTER_W / scene.width;
        small.width = POSTER_W; small.height = Math.round(scene.height * k);
        const sx = small.getContext('2d')!; sx.imageSmoothingQuality = 'high'; sx.drawImage(big, 0, 0, small.width, small.height);
        return small.toDataURL('image/jpeg', .82);
      } finally { res.release(); }
    });
    queue = p.catch(() => null);
    posters.set(scene.id, p);
    p.catch(() => posters.delete(scene.id));
  }
  return p;
}

/** a template's poster frame as a still picture, drawn when it comes near the visible part (a shimmer until then) */
export const ScenePoster = memo(function ScenePoster({ scene }: { scene: RegisteredScene }) {
  const [ref, near] = useNear<HTMLDivElement>('300px'), [url, setUrl] = useState('');
  useEffect(() => {
    if (!near || url || !scene.draw) return;
    let live = true;
    posterURL(scene).then(u => { if (live) setUrl(u); }).catch(() => {});
    return () => { live = false; };
  }, [near, scene, url]);
  return (
    <div ref={ref} className={'sp' + (url ? '' : ' tt-ph')} style={{ aspectRatio: `${scene.width} / ${scene.height}` }}>
      {url && <img src={url} alt="" draggable={false} />}
    </div>
  );
});
