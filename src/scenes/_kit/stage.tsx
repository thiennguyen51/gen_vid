import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { leaveBlack, leaveDom, leaveOn, leaveT } from './leave';
import { accepts, defaultValues, durationOf, imageKey, parseImages, parseShots, type SceneConfig, type SceneDef, type SceneImages, type SceneVideos, type Values } from './types';
import { easeVars } from './anim';
import { resolveImageUrl } from './recolor';

/* ---------- what an input set needs loaded ---------- */
/** text of the inputs (the font glyphs to load) */
const textOf = (cfg: SceneConfig, v: Values) => Object.entries(cfg).flatMap(([k, f]) =>
  f.type === 'text' ? [v[k] ?? ''] : f.type === 'shots' ? parseShots(v[k]).map(s => s.text) : []).join('\n');
/** pictures of the inputs: [name in `images`, url] */
const picsOf = (cfg: SceneConfig, v: Values) => Object.entries(cfg).flatMap(([k, f]): [string, string][] =>
  f.type === 'image' ? [[k, v[k] ?? '']]
  : f.type === 'images' ? parseImages(v[k]).map((it, i) => [imageKey(k, i), it.src])
  : f.type === 'shots' ? parseShots(v[k]).flatMap((it, i): [string, string][] => it.kind === 'image' ? [[imageKey(k, i), it.src]] : [])
  : []);
/** pictures a template derives from its inputs (e.g. recoloured to the colour set, recolor.ts): [name in `images`, url] */
const derivedOf = (scene: SceneDef, v: Values): [string, string][] => Object.entries(scene.derived?.(v) ?? {});
/** clips of the inputs: [name in `videos`, url] */
const clipsOf = (cfg: SceneConfig, v: Values) => Object.entries(cfg).flatMap(([k, f]): [string, string][] =>
  f.type === 'video' ? [[k, v[k] ?? '']]
  : f.type === 'shots' ? parseShots(v[k]).flatMap((it, i): [string, string][] => it.kind === 'video' ? [[imageKey(k, i), it.src]] : [])
  : []);

/** Renders a w×h frame scaled to the available width.
    Uses CSS zoom, not transform: scale() — under a scaled ancestor Chrome's backdrop-filter loses the backdrop. */
export function Fit({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!, fit = () => setK(el.clientWidth / w);
    const ro = new ResizeObserver(fit); ro.observe(el); fit();
    return () => ro.disconnect();
  }, [w]);
  return (
    <div ref={ref} className="sc-fit" style={{ aspectRatio: `${w} / ${h}` }}>
      <div className="sc-fit-in" style={{ width: w, height: h, zoom: k }}>{children}</div>
    </div>
  );
}

/** Design (DOM) version at time t. CSS animations inside are paused and seeked to t, so @keyframes scrub like the canvas. */
export function DomStage({ scene, t, values }: { scene: SceneDef; t: number; values: Values }) {
  const ref = useRef<HTMLDivElement>(null);
  const tOut = scene.leave && leaveOn(values) ? leaveT(scene.leave, t, durationOf(scene, values)) : 0;   // its exit, when switched on (leave.ts)
  useLayoutEffect(() => {
    ref.current?.getAnimations({ subtree: true }).forEach(a => { a.pause(); a.currentTime = t * 1000; });
    if (scene.leave === 'text') leaveDom(ref.current, tOut, scene.height);
  });
  return (
    <div ref={ref} className="sc-dom" style={{ width: scene.width, height: scene.height, ...easeVars }}>
      <scene.Dom t={t} assets={scene.assets ?? {}} values={values} />
      {scene.leave && <div className="sc-leave" style={{ opacity: leaveBlack(scene.leave, tOut) }} />}
    </div>
  );
}

/** Render (canvas) version at time t. */
const NO_VIDEOS: SceneVideos = {};
export function CanvasStage({ scene, t, values, images, videos = NO_VIDEOS, ready }: { scene: SceneDef; t: number; values: Values; images: SceneImages; videos?: SceneVideos; ready: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), [, redraw] = useState(0);
  useEffect(() => {   // a video frame arrives after its seek → draw again
    const vs = Object.values(videos), f = () => redraw(x => x + 1);
    vs.forEach(v => v.addEventListener('seeked', f));
    return () => vs.forEach(v => v.removeEventListener('seeked', f));
  }, [videos]);
  useLayoutEffect(() => {
    const c = ref.current; if (!c || !scene.draw || !ready) return;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save(); scene.draw(ctx, t, images, values, videos); ctx.restore();
  });
  if (!scene.draw) return <div className="sc-todo">Chưa port sang canvas</div>;
  return <canvas ref={ref} className="sc-canvas" width={scene.width} height={scene.height} />;
}

/* ---------- resources ---------- */
const imgCache = new Map<string, Promise<HTMLImageElement>>();
function loadImg(src: string) {
  let p = imgCache.get(src);
  if (!p) {
    p = resolveImageUrl(src).then(url => new Promise<HTMLImageElement>((res, rej) => {   // a recolour: made first
      const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error(src)); im.src = url;
    }));
    imgCache.set(src, p); p.catch(() => imgCache.delete(src));
  }
  return p;
}
function dropImg(url: string) { if (url.startsWith('blob:')) { URL.revokeObjectURL(url); imgCache.delete(url); } }
/** blob: urls (files picked on this machine) inside a value — a plain url or the JSON of an `images` field */
const blobsIn = (s: string | undefined): string[] => s?.match(/blob:[^"\s,]+/g) ?? [];

// Google Fonts serves Vietnamese glyphs in a separate subset: ask for them explicitly, or the canvas draws fallback glyphs
const VI = 'ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ';

/** Fonts, fixed assets and image fields, loaded before the canvas draws (canvas does not redraw when they arrive). */
export function useSceneResources(scene: SceneDef, values: Values) {
  const cfg = scene.config ?? {};
  const [fontsOk, setFontsOk] = useState(false), [, setFontRev] = useState(0);
  const [assets, setAssets] = useState<SceneImages | null>(null);
  const [fieldImgs, setFieldImgs] = useState<SceneImages | null>(null);
  const [error, setError] = useState('');
  const textKey = textOf(cfg, values), imgKey = JSON.stringify([...picsOf(cfg, values), ...derivedOf(scene, values)]), vidKey = JSON.stringify(clipsOf(cfg, values));
  const [videos, setVideos] = useState<SceneVideos | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all((scene.fonts ?? []).map(f => document.fonts.load(f, VI + textKey)))
      .then(() => { if (live) { setFontsOk(true); setFontRev(r => r + 1); } })
      .catch(() => { if (live) setFontsOk(true); });
    return () => { live = false; };
  }, [scene, textKey]);
  useEffect(() => {   // a subset that arrives later → redraw
    const f = () => setFontRev(r => r + 1);
    document.fonts.addEventListener('loadingdone', f);
    return () => document.fonts.removeEventListener('loadingdone', f);
  }, []);
  useEffect(() => {
    let live = true;
    const own = new Set(Object.keys(scene.derived?.(values) ?? {}));   // a fixed picture the template derives (recolours) instead
    Promise.all(Object.entries(scene.assets ?? {}).filter(([k]) => !own.has(k)).map(async ([k, u]) => [k, await loadImg(u)] as const))
      .then(e => { if (live) setAssets(Object.fromEntries(e)); })
      .catch(e => { if (live) setError('Không tải được ' + (e as Error).message); });
    return () => { live = false; };
  }, [scene]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true;
    const list = (JSON.parse(imgKey) as [string, string][]).filter(([, u]) => u);
    Promise.all(list.map(async ([k, u]) => [k, await loadImg(u)] as const))
      .then(e => { if (live) { setFieldImgs(Object.fromEntries(e)); setError(''); } })
      .catch(e => { if (live) setError('Không tải được ảnh ' + (e as Error).message); });
    return () => { live = false; };
  }, [imgKey]);

  useEffect(() => {   // own <video> elements (not shared): each stage seeks its copy to its own time
    let live = true; const els: HTMLVideoElement[] = [];
    const list = (JSON.parse(vidKey) as [string, string][]).filter(([, u]) => u);
    Promise.all(list.map(([k, u]) => new Promise<[string, HTMLVideoElement]>((res, rej) => {
      const v = document.createElement('video'); els.push(v);
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.addEventListener('loadeddata', () => res([k, v]), { once: true });
      v.addEventListener('error', () => rej(new Error(u)), { once: true });
      v.src = u;
    })))
      .then(e => { if (live) setVideos(Object.fromEntries(e)); })
      .catch(e => { if (live) setError('Không đọc được video ' + (e as Error).message); });
    return () => { live = false; els.forEach(v => { v.removeAttribute('src'); v.load(); }); };
  }, [vidKey]);

  const images = useMemo(() => ({ ...assets, ...fieldImgs }), [assets, fieldImgs]);
  return { ready: fontsOk && !!assets && !!fieldImgs && !!videos, images, videos: videos ?? NO_VIDEOS, error };
}

/** The same resources, loaded once outside React (video export). Each call gets its own <video> elements:
    call `release()` when done. */
export async function loadSceneResources(scene: SceneDef, values: Values) {
  const cfg = scene.config ?? {};
  await Promise.all((scene.fonts ?? []).map(f => document.fonts.load(f, VI + textOf(cfg, values)).catch(() => [])));
  const images: SceneImages = {};
  const derived = derivedOf(scene, values), own = new Set(derived.map(([k]) => k));
  const pics: [string, string][] = [...Object.entries(scene.assets ?? {}).filter(([k]) => !own.has(k)), ...picsOf(cfg, values), ...derived];
  await Promise.all(pics.filter(([, u]) => u).map(async ([k, u]) => { images[k] = await loadImg(u); }));
  const videos: SceneVideos = {}, els: HTMLVideoElement[] = [];
  await Promise.all(clipsOf(cfg, values).filter(([, u]) => u).map(([k, u]) => new Promise<void>((res, rej) => {
    const v = document.createElement('video'); els.push(v);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.addEventListener('loadeddata', () => { videos[k] = v; res(); }, { once: true });
    v.addEventListener('error', () => rej(new Error(u)), { once: true });
    v.src = u;
  })));
  return { images, videos, release: () => els.forEach(v => { v.removeAttribute('src'); v.load(); }) };
}

/** Current config values of a scene. Text, colours, boxes are remembered in this browser; images / videos (local files) and data are not. */
const keep = (type: string) => type !== 'image' && type !== 'images' && type !== 'shots' && type !== 'video' && type !== 'data';
export function useSceneValues(scene: SceneDef & { id: string }) {
  const cfg = scene.config ?? {}, key = 'momo-scene:' + scene.id;
  const [values, setValues] = useState<Values>(() => {
    const v = defaultValues(cfg);
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      for (const [k, f] of Object.entries(cfg)) if (keep(f.type) && typeof saved[k] === 'string' && accepts(f, saved[k])) v[k] = saved[k];
    } catch { /* no storage */ }
    return v;
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(Object.entries(cfg).filter(([, f]) => keep(f.type)).map(([k]) => [k, values[k]])))); }
    catch { /* no storage */ }
  }, [key, cfg, values]);
  const set = (k: string, v: string) => setValues(old => { const now = blobsIn(v); blobsIn(old[k]).filter(u => !now.includes(u)).forEach(dropImg); return { ...old, [k]: v }; });
  const reset = () => setValues(old => { Object.values(old).flatMap(blobsIn).forEach(dropImg); return defaultValues(cfg); });
  return { values, set, reset };
}

/** Playback clock: t in [0, duration]. */
export function useClock(duration: number, loop: boolean) {
  const [t, setT] = useState(0), [playing, setPlaying] = useState(false);
  const tRef = useRef(0); tRef.current = t;
  useEffect(() => {
    if (!playing) return;
    let id = 0; const t0 = performance.now(), from = tRef.current >= duration - 1e-3 ? 0 : tRef.current;
    const tick = (now: number) => {
      let nt = from + (now - t0) / 1000;
      if (nt >= duration) {
        if (!loop) { setT(duration); setPlaying(false); return; }
        nt %= duration;
      }
      setT(nt); id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, duration, loop]);
  return { t, setT: (v: number) => setT(Math.max(0, Math.min(duration, v))), playing, setPlaying };
}
