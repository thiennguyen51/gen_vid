import { useEffect, useMemo, useRef, useState } from 'react';
import type { Asset, AudioAsset, Box, ClipAsset, ImageAsset, Unit, VideoInfo, VideoSource } from './types';
import { clamp, isVideoFile, probeVideo } from './lib/video';
import { detectScenes, wholeVideoUnit } from './lib/detectScenes';
import { refineTaps } from './lib/refineTaps';
import { groupUnits, SPLIT_LEVELS, type SplitLevel } from './lib/groupUnits';
import { clipStep, dropLeadingAuto } from './lib/stepClips';
import type { SceneKind, Values } from './scenes/_kit/types';
import { captureFrames, freezeTime, saveBlob, snapThumbs } from './lib/screenshots';
import { HighlightEditor } from './components/HighlightEditor';
import { ScreenFigure } from './components/ScreenFigure';
import { StepClip } from './components/StepClip';
import { ASSET_MIME, ClipBuilder, firstFor, fitsFrame, type AssetRef, type AudioClip, type ClipBlock, type FrameId } from './components/ClipBuilder';
import { COVER_INPUTS, NO_INPUTS, TEMP_TITLE, stepInputs } from './components/TemplatePreview';
import { sceneById, scenesOfKind } from './scenes/_kit/registry';
import { IMAGE_MIME } from './scenes/_kit/ConfigPanel';
import { LIB_ID, libraryName } from './components/LibraryPanel';
import { onStudioApp, publishAssets, type AssetLite, type StudioApp, type TimelineLoad } from './studioLink';
import { resetSkips } from './coach';

const fmtT = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const slug = (s: string) => s.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'clip';
const shotName = (base: string, i: number, j: number) => `${base}_doan-${String(i + 1).padStart(2, '0')}_man-${j + 1}.png`;
const isImage = (f: File) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif)$/i.test(f.name);
const isAudio = (f: File) => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name);
const clipSpan = (u: Unit[]) => ({ a: u[0].a, b: u[u.length - 1].end });
/** the clips of a recording cut at a level (as "Tách" confirms them) */
const cutOf = (units: Unit[], level: SplitLevel) => groupUnits(units, level).map(dropLeadingAuto).map(g => clipStep(g).map(u => ({ ...u, hlAuto: !!u.hl && !u.hlUser })));
/** asset list → timeline (ClipBuilder reads it on drop) */
const dragAsset = (kind: Asset['kind'], id: string, url?: string) => ({
  draggable: true,
  onDragStart: (e: React.DragEvent) => {
    e.dataTransfer.setData(ASSET_MIME, `${kind}|${id}`); e.dataTransfer.effectAllowed = 'copy';
    if (url) e.dataTransfer.setData(IMAGE_MIME, url);   // a picture also fits an image input of the Inspector
  },
});

/** a block of the clip as the user set it: template + (step) the clip / image asset it takes */
type BlockSpec = { key: string; kind: SceneKind; sceneId: string; asset: string | null; speed?: number; transition?: boolean };
type AudioSpec = { key: string; asset: string; start: number; volume?: number; speed?: number };
let seq = 0;
/** the first template of a kind in a frame */
const tplFor = (kind: SceneKind, f: FrameId) => firstFor(scenesOfKind(kind), f);
/** the same template in another frame, by name: x ↔ x-doc, x-ngang ↔ x-doc ↔ x-vuong */
function counterpart(id: string, kind: SceneKind, f: FrameId) {
  const base = id.replace(/-(doc|ngang|vuong)$/, '');
  return [base, `${base}-${f}`, `${base}-doc`, `${base}-ngang`, `${base}-vuong`].map(sceneById).find(sc => sc && sc.id !== id && sc.kind === kind && fitsFrame(sc, f))?.id ?? null;
}
const newBlock = (kind: SceneKind, f: FrameId, asset: string | null = null, sceneId?: string): BlockSpec | null => {
  const id = sceneId ?? tplFor(kind, f);
  return id ? { key: `b${++seq}`, kind, sceneId: id, asset } : null;
};
/** a step block with no clip: text only (the template hides the phone) */
const NO_ASSET: Values = { headline: TEMP_TITLE, headline2: '', video: '', subs: '[]', screens: '[]' };

/** the recording being split: read → choose how to cut (review) → its clips go into the assets */
type Split = { source: string; video: VideoInfo; units: Unit[]; level: SplitLevel; phase: 'reading' | 'review'; progress: number; again: boolean };

function loadImage(f: File): Promise<ImageAsset> {
  const url = URL.createObjectURL(f), im = new Image();
  im.src = url;
  return im.decode().then(() => ({ kind: 'image' as const, id: `i${++seq}`, url, name: f.name, w: im.naturalWidth, h: im.naturalHeight }))
    .catch(e => { URL.revokeObjectURL(url); throw e; });
}
function loadAudio(f: File): Promise<AudioAsset> {
  const url = URL.createObjectURL(f), a = new Audio();
  a.preload = 'metadata'; a.src = url;
  return new Promise((res, rej) => {
    a.addEventListener('loadedmetadata', () => res({ kind: 'audio', id: `m${++seq}`, url, name: f.name, dur: a.duration }), { once: true });
    a.addEventListener('error', () => { URL.revokeObjectURL(url); rej(new Error(f.name)); }, { once: true });
  });
}

export default function App() {
  const [sources, setSources] = useState<VideoSource[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [split, setSplit] = useState<Split | null>(null);
  // recordings waiting to be split; `auto` (added by Ask AI): split with the default cut, no review, then told the source id
  const queue = useRef<{ f: File; auto?: (source: string | null) => void }[]>([]), busy = useRef(false);
  const [queued, setQueued] = useState(0);
  const [editing, setEditing] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [over, setOver] = useState(false);
  /** clip asset opened in the Asset tab (player + screenshots) */
  const [opened, setOpened] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // the clip: blocks the user puts together (a step block may take one clip / image asset) + the audio track
  const [specs, setSpecs] = useState<BlockSpec[]>([]);     // starts empty: cover / end / steps are all optional
  const [track, setTrack] = useState<AudioSpec[]>([]);
  const [frame, setFrame] = useState<FrameId>('ngang');
  /** another frame: each block takes its template's counterpart there (end ↔ end-doc, banner-ngang ↔ banner-doc…), else
      the first template of its kind (none → kept, flagged and skipped). A square template fits both and stays. */
  function changeFrame(f: FrameId) {
    setFrame(f);
    setSpecs(list => list.map(b => fitsFrame(sceneById(b.sceneId), f) ? b : { ...b, sceneId: counterpart(b.sceneId, b.kind, f) ?? tplFor(b.kind, f) ?? b.sceneId }));
  }
  // template inputs changed by the user, per block key, over the automatic ones
  const [edits, setEdits] = useState<Record<string, Values>>({});
  // clip-wide inputs (logo, colour set…): one value for every block
  const [shared, setShared] = useState<Values>({});

  const groups = useMemo(() => split ? groupUnits(split.units, split.level).map(dropLeadingAuto) : [], [split?.units, split?.level]);
  const counts = useMemo(() => split ? (Object.keys(SPLIT_LEVELS) as SplitLevel[]).map(k => [k, groupUnits(split.units, k).length] as const) : [], [split?.units]);

  /* ---------- adding files ---------- */
  async function handleFiles(list: FileList | null) {
    if (!list) return;
    const skipped: string[] = [];
    for (const f of [...list]) {
      if (isVideoFile(f)) queue.current.push({ f });
      else if (isImage(f)) await loadImage(f).then(a => setAssets(x => [...x, a])).catch(() => skipped.push(f.name));
      else if (isAudio(f)) await loadAudio(f).then(a => setAssets(x => [...x, a])).catch(() => skipped.push(f.name));
      else skipped.push(f.name);
    }
    setNotice(skipped.length ? `Không dùng được: ${skipped.join(', ')} — nhận video quay màn hình, hình ảnh, audio.` : '');
    setQueued(queue.current.length);
    if (!busy.current) nextVideo();
  }

  /** split the next recording of the queue */
  async function nextVideo() {
    const q = queue.current.shift(); setQueued(queue.current.length);
    if (!q) { busy.current = false; return; }
    const f = q.f;
    busy.current = true;
    const url = URL.createObjectURL(f);
    let info: VideoInfo;
    try { info = await probeVideo(url, f.name); }
    catch {
      URL.revokeObjectURL(url); q.auto?.(null);
      setNotice(`Chưa đọc được video "${f.name}". Video quay màn hình iPhone thường ở định dạng HEVC: mở tool bằng Safari hoặc Chrome trên máy Mac, hoặc trên iPhone chọn Cài đặt → Camera → Định dạng → Tương thích nhất rồi quay lại.`);
      return nextVideo();
    }
    const source = `v${++seq}`;
    setSplit({ source, video: info, units: [], level: 'mid', phase: 'reading', progress: 0, again: false });
    try {
      const us = await detectScenes(info.url, info.dur, p => setSplit(s => s && { ...s, progress: clamp(p / 2) }));
      if (us.length < 2) { setNotice(`"${f.name}": không thấy chỗ chuyển màn hình nào — giữ cả video thành 1 đoạn.`); await keepWhole(source, info, us); return q.auto?.(source); }
      try { await refineTaps(info, us); } catch { /* keep the coarse boxes */ }
      await snapThumbs(info, us);
      if (q.auto) { commit(source, info, us, cutOf(us, 'mid')); return q.auto(source); }   // Ask AI: the default cut, no review
      setSplit(s => s && { ...s, units: us, phase: 'review' });
    } catch {
      setNotice(`"${f.name}": không đọc được video — giữ cả video thành 1 đoạn.`);
      await keepWhole(source, info, []);
      q.auto?.(source);
    }
  }

  /** the clips of a recording go into the assets. A new cut of the same recording replaces its clips; ids stay
      `<source>:<n>`, so the blocks keep "Đoạn n". */
  function commit(source: string, video: VideoInfo, units: Unit[], clips: Unit[][]) {
    setSources(s => [...s.filter(x => x.id !== source), { id: source, video, units }]);
    setAssets(a => {
      const fresh: ClipAsset[] = clips.map((g, i) => ({ kind: 'clip', id: `${source}:${i + 1}`, source, n: i + 1, units: g }));
      const at = a.findIndex(x => x.kind === 'clip' && x.source === source);
      const rest = a.filter(x => !(x.kind === 'clip' && x.source === source));
      const pos = at < 0 ? rest.filter(x => x.kind === 'clip').length : at;
      return [...rest.slice(0, pos), ...fresh, ...rest.slice(pos)];
    });
    setSplit(null); setEditing(null);
    busy.current = false; nextVideo();
  }
  async function keepWhole(source: string, video: VideoInfo, units: Unit[]) {
    const one = [wholeVideoUnit(video.dur)];
    await snapThumbs(video, one).catch(() => {});
    commit(source, video, units.length ? units : one, [one]);
  }
  function confirmSplit() {
    if (!split) return;
    commit(split.source, split.video, split.units, cutOf(split.units, split.level));
  }
  function cancelSplit() {
    if (!split) return;
    if (!split.again) URL.revokeObjectURL(split.video.url);
    setSplit(null); setEditing(null); busy.current = false; nextVideo();
  }
  function reSplit(src: VideoSource) {
    if (busy.current) { setNotice('Đang tách một video khác — chờ xong rồi chọn lại.'); return; }
    busy.current = true;
    setSplit({ source: src.id, video: src.video, units: src.units, level: 'mid', phase: 'review', progress: 1, again: true });
  }
  const updateUnit = (i: number, hl: Box | null) =>
    setSplit(s => s && { ...s, units: s.units.map((u, k) => k === i ? { ...u, hl, hlUser: true, hlAuto: false } : u) });
  const removeUnit = (i: number) => setSplit(s => s && s.units.length > 1 ? { ...s, units: s.units.filter((_, k) => k !== i) } : s);

  /* ---------- removing assets (blocks that used them fall back to text only; audio items go) ---------- */
  function removeAsset(id: string) {
    const a = assets.find(x => x.id === id); if (!a) return;
    const left = assets.filter(x => x.id !== id);
    setAssets(left);
    setTrack(tr => tr.filter(x => x.asset !== id));
    if (a.kind !== 'clip') { if (a.url.startsWith('blob:')) URL.revokeObjectURL(a.url); }   // a Library picture is not a blob
    else if (!left.some(x => x.kind === 'clip' && x.source === a.source)) dropSource(a.source);
  }
  function dropSource(id: string) {
    const s = sources.find(x => x.id === id); if (!s) return;
    setSources(list => list.filter(x => x.id !== id));
    setAssets(list => list.filter(x => !(x.kind === 'clip' && x.source === id)));
    URL.revokeObjectURL(s.video.url);
  }

  /* ---------- downloads ---------- */
  async function saveShots(video: VideoInfo, list: { u: Unit; name: string }[]) {
    if (saving) return;
    setSaving(true);
    try {
      const blobs = await captureFrames(video, list.map(x => freezeTime(x.u)));
      blobs.forEach((b, k) => saveBlob(b, list[k].name));
    } catch { setNotice('Không chụp được ảnh từ video, thử lại nhé.'); }
    finally { setSaving(false); }
  }
  function saveJSON(src: VideoSource, clips: ClipAsset[]) {
    const base = slug(src.video.name);
    const data = {
      video: { name: src.video.name, width: src.video.vw, height: src.video.vh, duration: src.video.dur },
      segments: clips.map((c, i) => ({
        segment: c.n, ...clipSpan(c.units),
        screens: c.units.map(({ thumbURL: _t, ...u }, j) => ({ ...u, freeze: freezeTime(u), screenshot: shotName(base, i, j) })),
      })),
    };
    saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${base}_assets.json`);
  }

  /* ---------- the clip ---------- */
  const srcOf = (id: string) => sources.find(s => s.id === id);
  const clips = assets.filter((a): a is ClipAsset => a.kind === 'clip');
  /** a cut clip dropped / added to the clip: a "clip" block (full-frame video), else a step block */
  const clipKind: SceneKind = tplFor('clip', frame) ? 'clip' : 'step';
  const images = assets.filter((a): a is ImageAsset => a.kind === 'image');
  const audios = assets.filter((a): a is AudioAsset => a.kind === 'audio');
  const clipLabel = (c: ClipAsset) => `Đoạn ${c.n}` + (sources.length > 1 ? ` · ${srcOf(c.source)?.video.name ?? ''}` : '') +
    ` · ${fmtT(clipSpan(c.units).a)}–${fmtT(clipSpan(c.units).b)}`;

  const blocks: ClipBlock[] = (() => {
    let n = 0, m = 0, c = 0;
    return specs.map(b => {
      if (b.kind === 'clip') {   // the cut clip, full frame: the file + its start / end in it
        const a = assets.find(x => x.id === b.asset), src = a?.kind === 'clip' ? srcOf(a.source) : undefined;
        const auto: Values = a?.kind === 'clip' && src ? { video: src.video.url, start: clipSpan(a.units).a.toFixed(3), end: clipSpan(a.units).b.toFixed(3) } : {};
        return { key: b.key, kind: b.kind, label: `Clip ${++m}`, sceneId: b.sceneId, asset: a?.kind === 'clip' ? a.id : null, auto };
      }
      // cover: the temporary title for the clip's own covers (title / chip / sub); a banner keeps its own sample text
      if (b.kind !== 'step') return { key: b.key, kind: b.kind, label: b.kind === 'cover' ? 'Cover' : b.kind === 'end' ? 'End' : `Cảnh ${++c}`, sceneId: b.sceneId,
        auto: b.kind === 'cover' && sceneById(b.sceneId)?.config?.title ? COVER_INPUTS : NO_INPUTS };
      const a = assets.find(x => x.id === b.asset), label = `Bước ${++n}`, src = a?.kind === 'clip' ? srcOf(a.source) : undefined;
      const auto = a?.kind === 'clip' && src ? stepInputs(a.units, n, src.video.url)
        : a?.kind === 'image' ? { ...NO_ASSET, label, screens: JSON.stringify([{ src: a.url, hl: '', pop: '' }]) }
        : { ...NO_ASSET, label };
      return { key: b.key, kind: b.kind, label, sceneId: b.sceneId, asset: a && a.kind !== 'audio' ? a.id : null, auto };
    }).map((x, i): ClipBlock => ({ ...x, speed: specs[i].speed ?? 1, transition: !!specs[i].transition }));
  })();
  /** add a block: cover first, end last, a step / clip before the end (or at `index`) */
  function addBlock(kind: SceneKind, asset: string | null = null, index?: number, sceneId?: string) {
    const b = newBlock(kind, frame, asset, sceneId); if (!b) return;
    setSpecs(list => {
      if (index != null) return [...list.slice(0, index), b, ...list.slice(index)];
      if (kind === 'cover') return [b, ...list];
      if (kind === 'end') return [...list, b];
      const e = list.length && list[list.length - 1].kind === 'end' ? list.length - 1 : list.length;
      return [...list.slice(0, e), b, ...list.slice(e)];
    });
  }
  const patch = (key: string, p: Partial<BlockSpec>) => setSpecs(list => list.map(b => b.key === key ? { ...b, ...p } : b));
  const reorder = (key: string, index: number) => setSpecs(list => {
    const b = list.find(x => x.key === key); if (!b) return list;
    const rest = list.filter(x => x.key !== key);
    return [...rest.slice(0, index), b, ...rest.slice(index)];
  });
  /** a Library picture used on the timeline becomes an image asset (once: id lib:<url>) */
  function libraryAsset(url: string, name = libraryName(decodeURIComponent(url.split('/').pop() ?? url))) {
    const id = LIB_ID + url;
    if (!assets.some(a => a.id === id)) {
      setAssets(x => x.some(a => a.id === id) ? x : [...x, { kind: 'image', id, url, name, w: 0, h: 0 }]);
      const im = new Image();
      im.onload = () => setAssets(x => x.map(a => a.id === id && a.kind === 'image' ? { ...a, w: im.naturalWidth, h: im.naturalHeight } : a));
      im.src = url;
    }
    return id;
  }
  const addAudio = (asset: string, start?: number) => setTrack(tr => {
    // default: after the last item on the track
    const s = start ?? tr.reduce((m, x) => Math.max(m, x.start + (audios.find(a => a.id === x.asset)?.dur ?? 0) / (x.speed ?? 1)), 0);
    return [...tr, { key: `a${++seq}`, asset, start: s }];
  });

  /* ---------- driven from outside: Ask AI's tools (window.studio.*) and popup — studioLink.ts ---------- */
  const analysisSrc = useRef(new Map<string, string>());   // a recording cut by analyze_recording → its source, once
  /** a clip from Ask AI (window.studio.loadTimeline): replaces the timeline, or is appended to it (before its end block);
      assets are taken as they are, recordings cut by analyze_recording / pictures / audio files by URL become assets;
      the inputs it gives become the blocks' edits (clip-wide ones: the clip's) */
  function loadTimeline(t: TimelineLoad) {
    const add: Asset[] = [], srcs: VideoSource[] = [], pics = new Map<string, string>();
    for (const [id, a] of Object.entries(t.analyses)) {
      const had = analysisSrc.current.get(id);
      if (had && sources.some(x => x.id === had)) continue;
      const s = `v${++seq}`; analysisSrc.current.set(id, s); srcs.push({ id: s, video: a.info, units: a.units });
      a.steps.forEach((g, i) => add.push({ kind: 'clip', id: `${s}:${i + 1}`, source: s, n: i + 1, units: g.map(u => ({ ...u, hlAuto: !!u.hl && !u.hlUser })) }));
    }
    const picture = (im: { url: string; name: string }) => {
      if (im.url.startsWith('/library/')) return libraryAsset(im.url);
      let id = pics.get(im.url);
      if (!id) { id = `i${++seq}`; pics.set(im.url, id); add.push({ kind: 'image', id, url: im.url, name: im.name, w: 0, h: 0 }); }
      return id;
    };
    const next: BlockSpec[] = [], given: Record<string, Values> = {}, wide: Values = {};
    for (const b of t.blocks) {
      const key = `b${++seq}`;
      next.push({ key, kind: b.kind, sceneId: b.template, speed: b.speed, transition: b.transition,
        asset: b.asset ?? (b.clip ? `${analysisSrc.current.get(b.clip.analysis)}:${b.clip.segment}` : b.image ? picture(b.image) : null) });
      const cfg = sceneById(b.template)?.config ?? {}, own: Values = {};
      for (const [k, v] of Object.entries(b.inputs)) if (cfg[k]?.shared) wide[k] ??= v; else own[k] = v;
      given[key] = own;
    }
    const tracks: AudioSpec[] = t.audio.map(x => {
      let id = x.asset;
      if (!id) { id = `m${++seq}`; add.push({ kind: 'audio', id, url: x.url, name: x.name, dur: x.dur }); }
      return { key: `a${++seq}`, asset: id, start: x.start, volume: x.volume, speed: x.speed };
    });
    setSources(s => [...s, ...srcs]);
    setAssets(a => [...a, ...add]);
    if (t.mode === 'append') {
      setSpecs(list => {
        const e = list.length && list[list.length - 1].kind === 'end' && !next.some(b => b.kind === 'end') ? list.length - 1 : list.length;
        return [...list.slice(0, e), ...next, ...list.slice(e)];
      });
      setTrack(tr => [...tr, ...tracks]); setEdits(e => ({ ...e, ...given })); setShared(sh => ({ ...wide, ...sh }));
    } else {
      setFrame(t.frame); setSpecs(next); setTrack(tracks); setEdits(given); setShared(wide); resetSkips();
    }
  }
  /** files added from Ask AI: pictures / audio at once, recordings split with the default cut (no review) */
  async function addFilesFromAI(files: File[]) {
    const pending = files.map(f => {
      if (isImage(f)) return loadImage(f).then(a => { setAssets(x => [...x, a]); return a.id; }).catch(() => null);
      if (isAudio(f)) return loadAudio(f).then(a => { setAssets(x => [...x, a]); return a.id; }).catch(() => null);
      if (!isVideoFile(f)) return Promise.resolve(null);
      return new Promise<string | null>(res => queue.current.push({ f, auto: res }));
    });
    // the queue starts before waiting: a recording's promise only settles once it is split
    setQueued(queue.current.length);
    if (!busy.current) nextVideo();
    return Promise.all(pending);
  }
  /** the Asset tab as the AI and the popup see it */
  const lite: AssetLite[] = useMemo(() => assets.flatMap((a): AssetLite[] => {
    if (a.kind === 'image') return [{ kind: 'image', id: a.id, name: a.name, url: a.url, w: a.w, h: a.h, library: a.id.startsWith(LIB_ID) }];
    if (a.kind === 'audio') return [{ kind: 'audio', id: a.id, name: a.name, url: a.url, dur: a.dur }];
    const src = sources.find(x => x.id === a.source);
    return src ? [{ kind: 'clip', id: a.id, name: `${src.video.name} · Đoạn ${a.n}`, source: src.id, n: a.n, start: clipSpan(a.units).a, end: clipSpan(a.units).b, url: src.video.url, units: a.units }] : [];
  }).concat(sources.map(x => ({ kind: 'recording', id: x.id, name: x.video.name, url: x.video.url, dur: x.video.dur,
    clips: assets.filter(a => a.kind === 'clip' && a.source === x.id).map(a => a.id) }))), [assets, sources]);
  useEffect(() => publishAssets({ assets: lite }), [lite]);
  const link = useRef<StudioApp>(null!);
  link.current = {
    assets: () => lite,
    timeline: () => ({ frame, shared, blocks: specs.map(b => ({ kind: b.kind, template: b.sceneId, asset: b.asset, inputs: edits[b.key] ?? {}, speed: b.speed ?? 1, transition: !!b.transition })),
      audio: track.map(x => ({ asset: x.asset, start: x.start, volume: x.volume ?? 1, speed: x.speed ?? 1 })) }),
    load: loadTimeline, addFiles: addFilesFromAI, addLibrary: url => libraryAsset(url),
  };
  useEffect(() => onStudioApp({
    assets: () => link.current.assets(), timeline: () => link.current.timeline(), load: t => link.current.load(t),
    addFiles: f => link.current.addFiles(f), addLibrary: u => link.current.addLibrary(u),
  }), []);

  const assetRefs: AssetRef[] = [
    ...clips.map(c => ({ id: c.id, label: clipLabel(c), kind: 'clip' as const })),
    ...images.map(i => ({ id: i.id, label: i.name, kind: 'image' as const })),
  ];
  const audioClips: AudioClip[] = track.flatMap(x => {
    const a = audios.find(y => y.id === x.asset);
    return a ? [{ key: x.key, asset: a.id, label: a.name, url: a.url, dur: a.dur / (x.speed ?? 1), start: x.start, volume: x.volume ?? 1, speed: x.speed ?? 1 }] : [];
  });
  const used = new Set<string | null>([...specs.map(b => b.asset), ...track.map(x => x.asset)]);
  const editU = split && editing != null ? split.units[editing] : null;

  /* ---------- Asset tab (Resources panel of the studio) ---------- */
  const assetPanel = (
    <div className="ap">
      <div
        className={'drop sm' + (over ? ' over' : '')} data-coach="asset-drop"
        onClick={() => fileRef.current?.click()}
        onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); handleFiles(e.dataTransfer.files); }}
      >
        <b>Kéo thả file</b> hoặc bấm để chọn
        <span className="hint">video quay màn hình (→ đoạn clip) · hình · audio</span>
      </div>
      <input ref={fileRef} type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />
      {notice && <div className="notice">{notice}<button className="lnk asset-x" onClick={() => setNotice('')} title="Đóng">✕</button></div>}

      {split?.phase === 'reading' && (
        <div className="ap-reading">
          <b>Đang đọc {split.video.name}…</b>
          <span className="hint">Tìm chỗ chuyển màn hình và nút đã bấm — giữ tab mở.{queued > 0 && ` Còn ${queued} video chờ.`}</span>
          <div className="prog"><i style={{ width: (split.progress * 100).toFixed(0) + '%' }} /></div>
        </div>
      )}
      {split?.phase === 'review' && <div className="hint">Đang chờ chọn cách tách {split.video.name}…</div>}

      {!assets.length && !split && <div className="hint">Chưa có asset nào.</div>}

      {/* clips, per recording */}
      {sources.map(src => {
        const cs = clips.filter(c => c.source === src.id), base = slug(src.video.name);
        if (!cs.length) return null;
        return (
          <div className="ap-grp" key={src.id}>
            <div className="ap-h">
              <b title={src.video.name}>🎞 {src.video.name}</b>
              <span className="hint">{src.video.vw}×{src.video.vh} · {fmtT(src.video.dur)} · {cs.length} đoạn</span>
            </div>
            <div className="ap-acts">
              <button className="lnk" data-coach="asset-addall" onClick={() => cs.forEach(c => addBlock(clipKind, c.id))}>+ Thêm tất cả</button>
              {src.units.length > 1 && <button className="lnk" onClick={() => reSplit(src)}>Chọn lại cách tách</button>}
              <button className="lnk" disabled={saving} onClick={() => saveShots(src.video, cs.flatMap((c, i) => c.units.map((u, j) => ({ u, name: shotName(base, i, j) }))))}>{saving ? 'Đang chụp…' : '⬇ Ảnh'}</button>
              <button className="lnk" onClick={() => saveJSON(src, cs)}>⬇ JSON</button>
              <button className="lnk" onClick={() => dropSource(src.id)}>Bỏ video</button>
            </div>
            {cs.map((c, i) => { const span = clipSpan(c.units), open = opened === c.id; return (
              <div className={'ap-item' + (open ? ' open' : '')} key={c.id}>
                <div className="ap-row asset-drag" data-coach={`asset:${c.id}`} {...dragAsset('clip', c.id)} onClick={() => setOpened(open ? null : c.id)} onDoubleClick={() => addBlock(clipKind, c.id)}
                  title="Kéo vào track Video · bấm để xem · bấm đúp để thêm">
                  <div className="ap-thumbs">{c.units.slice(0, 3).map((u, j) => u.thumbURL ? <img key={j} src={u.thumbURL} alt="" /> : <i key={j} />)}</div>
                  <div className="ap-txt"><b>Đoạn {c.n}</b><span>{c.units.length} màn · {fmtT(span.a)}–{fmtT(span.b)}</span></div>
                  {used.has(c.id) && <span className="sc-tag ok">dùng</span>}
                  <button className="lnk asset-x" onClick={e => { e.stopPropagation(); removeAsset(c.id); }} title="Bỏ đoạn này khỏi asset">✕</button>
                </div>
                {open && (
                  <div className="ap-detail">
                    <StepClip src={src.video.url} a={span.a} b={span.b} aspect={src.video.vw / src.video.vh} />
                    <div className="shots">
                      {c.units.map((u, j) => (
                        <div className="shot" key={j}>
                          <ScreenFigure unit={u} caption={`${u.hl ? 'bấm' : 'kết quả'} · ${fmtT(freezeTime(u))}`} />
                          <button className="lnk" disabled={saving} onClick={() => saveShots(src.video, [{ u, name: shotName(base, i, j) }])}>Tải ảnh</button>
                        </div>
                      ))}
                    </div>
                    <button className="lnk" onClick={() => addBlock(clipKind, c.id)}>+ Thêm vào timeline</button>
                  </div>
                )}
              </div>
            ); })}
          </div>
        );
      })}

      {images.length > 0 && (
        <div className="ap-grp">
          <div className="ap-h"><b>🖼 Hình ảnh</b><span className="hint">{images.length} hình · màn hình cho block bước</span></div>
          <div className="ap-imgs">
            {images.map(im => (
              <div className="ap-img asset-drag" key={im.id} data-coach={`asset:${im.id}`} {...dragAsset('image', im.id, im.url)} onDoubleClick={() => addBlock('step', im.id)} title={`${im.name} · ${im.w}×${im.h} — kéo vào track Video, bấm đúp để thêm`}>
                <img src={im.url} alt="" />
                <span>{im.name}</span>
                {used.has(im.id) && <span className="sc-tag ok">dùng</span>}
                <button className="xbtn" onClick={() => removeAsset(im.id)} title="Bỏ hình">✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {audios.length > 0 && (
        <div className="ap-grp">
          <div className="ap-h"><b>♪ Audio</b><span className="hint">{audios.length} file · đặt lên track Audio</span></div>
          {audios.map(au => (
            <div className="ap-aud asset-drag" key={au.id} {...dragAsset('audio', au.id)} title="Kéo vào track Audio của timeline">
              <div className="ap-row">
                <div className="ap-txt"><b title={au.name}>{au.name}</b><span>{fmtT(au.dur)}</span></div>
                {used.has(au.id) ? <span className="sc-tag ok">dùng</span> : <button className="lnk" onClick={() => addAudio(au.id)}>+ Track</button>}
                <button className="lnk asset-x" onClick={() => removeAsset(au.id)} title="Bỏ audio">✕</button>
              </div>
              <audio src={au.url} controls preload="metadata" />
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      <ClipBuilder
        blocks={blocks} edits={edits} fileName={sources[0] ? slug(sources[0].video.name) : 'clip'}
        assetPanel={assetPanel} assetCount={assets.length}
        frame={frame} onFrame={changeFrame}
        onEdits={(key, e) => setEdits(m => ({ ...m, [key]: e }))}
        shared={shared} onShared={setShared}
        onTemplate={(key, id) => patch(key, { sceneId: id, ...(sceneById(id)?.kind ? { kind: sceneById(id)!.kind } : {}) })}   // any kind: the block becomes one of the template's (its asset is kept)
        onAdd={(kind, id, index) => addBlock(kind, null, index, id)}
        onRemove={key => { setSpecs(list => list.filter(b => b.key !== key)); setEdits(m => { const { [key]: _, ...rest } = m; return rest; }); }}
        onReorder={reorder}
        onSpeed={(key, speed) => patch(key, { speed })}
        onTransition={(key, on) => patch(key, { transition: on })}
        assets={assetRefs}
        onDropAsset={(asset, index) => asset.startsWith(LIB_ID) ? addBlock('step', libraryAsset(asset.slice(LIB_ID.length)), index)
          : addBlock(assets.find(a => a.id === asset)?.kind === 'clip' ? clipKind : 'step', asset, index)}
        onSetAsset={(key, asset) => patch(key, { asset: asset.startsWith(LIB_ID) ? libraryAsset(asset.slice(LIB_ID.length)) : asset })}
        working={split?.phase === 'reading' ? split.video.name : null}
        onLibrary={(url, name) => addBlock('step', libraryAsset(url, name))}
        audio={audioClips}
        audioAssets={audios.map(a => ({ id: a.id, label: `${a.name} · ${fmtT(a.dur)}`, kind: 'audio' as const }))}
        onAudioAdd={(asset, start) => addAudio(asset, start)}
        onAudioFiles={async files => {
          for (const f of [...files]) {
            if (!isAudio(f)) continue;
            const a = await loadAudio(f).catch(() => null);
            if (a) { setAssets(x => [...x, a]); addAudio(a.id); }
          }
        }}
        onAudioMove={(key, start) => setTrack(tr => tr.map(x => x.key === key ? { ...x, start } : x))}
        onAudioVolume={(key, volume) => setTrack(tr => tr.map(x => x.key === key ? { ...x, volume } : x))}
        onAudioSpeed={(key, speed) => setTrack(tr => tr.map(x => x.key === key ? { ...x, speed } : x))}
        onAudioRemove={key => setTrack(tr => tr.filter(x => x.key !== key))}
      />

      {/* choosing how to cut a recording: a dialog over the studio */}
      {split?.phase === 'review' && (
        <div className="modal on">
          <div className="mbox wide">
            <h3>{split.video.name}: tách thành {groups.length} đoạn?</h3>
            {queued > 0 && <span className="hint">Còn {queued} video chờ.</span>}
            <div className="hint" style={{ margin: 0 }}><b>Chi tiết</b>: mỗi lần bấm là 1 đoạn. <b>Gọn</b>: 2 lần bấm trên cùng một màn hình (kể cả popup) gộp thành 1 đoạn. Màn hình tự chuyển (loading, thông báo) không thành đoạn riêng. Khung nét đứt là nút tool dò được — bấm "✎ Chỉnh" để sửa, ✕ để bỏ màn hình đó.</div>
            <div className="seg" style={{ alignSelf: 'flex-start' }}>
              {counts.map(([k, n]) => <button key={k} className={k === split.level ? 'on' : ''} onClick={() => setSplit(s => s && { ...s, level: k })}>{SPLIT_LEVELS[k].label} · {n} đoạn</button>)}
            </div>
            <div className="split">
              {groups.map((g, i) => (
                <div className="grp" key={i}>
                  <div className="grp-h"><b>Đoạn {i + 1}</b></div>
                  <div className="row">
                    {g.map(u => { const k = split.units.indexOf(u); return (
                      <ScreenFigure key={k} unit={u} caption={u.hl ? 'bấm' : 'kết quả'}
                        onEdit={() => setEditing(k)} onRemove={split.units.length > 1 ? () => removeUnit(k) : undefined} />
                    ); })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mrow">
              <button className="btn sec" onClick={cancelSplit}>{split.again ? 'Huỷ' : 'Bỏ video này'}</button>
              <button className="btn sec" onClick={() => keepWhole(split.source, split.video, split.units)}>Giữ cả video 1 đoạn</button>
              <button className="btn pri" onClick={confirmSplit}>Tách thành {groups.length} đoạn</button>
            </div>
          </div>
        </div>
      )}

      {editU && editU.thumbURL && split && (
        <HighlightEditor
          src={editU.thumbURL} aspect={split.video.vw / split.video.vh} initial={editU.hl}
          onCancel={() => setEditing(null)}
          onDone={hl => { updateUnit(editing!, hl); setEditing(null); }}
        />
      )}
    </>
  );
}
