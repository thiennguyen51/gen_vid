/* "Dựng clip": the final clip as blocks of templates the user puts together, plus an audio track.
   Left: the template browser (no block selected — click or drag a template onto the timeline), or the inputs of the
   selected block (template, asset, fields) · right: the whole clip played block after block
   (canvas versions, as exported) with the audio · bottom: the timeline —
     video track: blocks side by side, as long as they last; drag a block to reorder, drop a clip / image asset to add a
                  step block there
     audio track: audio items at their start time; drag to move, drop an audio asset to add one
   Values of a block = template defaults < what the page passes (`auto`) < the user's edits. */
import { memo, useEffect, useRef, useState } from 'react';
import { sceneById, scenesOfKind } from '../scenes/_kit/registry';
import { CanvasStage, Fit, useClock, useSceneResources } from '../scenes/_kit/stage';
import { defaultValues, durationOf, posterOf, type RegisteredScene, type SceneKind, type Values } from '../scenes/_kit/types';
import { FPS, canExportVideo, exportClip, type ClipSegment } from '../lib/exportVideo';
import { saveBlob } from '../lib/screenshots';
import { TemplateInputs, editedFields } from './TemplateInputs';
import { TemplateSelect } from './TemplatePreview';
import '../scenes/_kit/scenes.css';

export type ClipBlock = { key: string; kind: SceneKind; label: string; sceneId: string; auto: Values; asset?: string | null };
export type AssetKind = 'clip' | 'image' | 'audio';
export type AssetRef = { id: string; label: string; kind: AssetKind };
/** an item of the audio track */
export type AudioClip = { key: string; asset: string; label: string; url: string; dur: number; start: number };

/** drag & drop between the asset list and the timeline: "<kind>|<id>" */
export const ASSET_MIME = 'application/x-momo-asset';
/** a template dragged from the browser: "<scene kind>|<scene id>" */
const TEMPLATE_MIME = 'application/x-momo-template';
/** the frame of the clip: every block's template must have this size */
export const FRAMES = { ngang: { w: 1920, h: 1080, label: 'Ngang 16:9' }, doc: { w: 1080, h: 1920, label: 'Dọc 9:16' } } as const;
export type FrameId = keyof typeof FRAMES;
export const fitsFrame = (sc: { width: number; height: number } | undefined, f: FrameId) => !!sc && sc.width === FRAMES[f].w && sc.height === FRAMES[f].h;
const KINDS: [SceneKind, string][] = [['cover', 'Cover · mở đầu'], ['clip', 'Clip · video toàn khung'], ['step', 'Bước'], ['end', 'End · kết']];
const BLOCK_MIME = 'application/x-momo-block';

type Props = {
  blocks: ClipBlock[];
  edits: Record<string, Values>;
  onEdits: (key: string, e: Values) => void;
  onTemplate: (key: string, sceneId: string) => void;
  /** add a block with this template (cover → first, end → last, step → before a trailing end) */
  onAdd: (kind: SceneKind, sceneId: string, index?: number) => void;
  onRemove: (key: string) => void;
  /** move block `key` to position `index` (index in the list without it) */
  onReorder: (key: string, index: number) => void;
  /** clip / image assets a step block can take */
  assets: AssetRef[];
  onAsset: (key: string, asset: string | null) => void;
  /** a clip / image asset dropped on the video track at block position `index` */
  onDropAsset: (asset: string, index: number) => void;
  audio: AudioClip[];
  /** audio assets ("+" of the audio track) */
  audioAssets: AssetRef[];
  /** start omitted: after the last item of the track */
  onAudioAdd: (asset: string, start?: number) => void;
  /** audio files picked from the "+" of the audio track: into the assets and onto the track */
  onAudioFiles: (files: FileList) => void;
  onAudioMove: (key: string, start: number) => void;
  onAudioRemove: (key: string) => void;
  fileName: string;
  frame: FrameId;
  onFrame: (f: FrameId) => void;
};

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const parseDrag = (dt: DataTransfer) => { const v = dt.getData(ASSET_MIME); const i = v.indexOf('|'); return i < 0 ? null : { kind: v.slice(0, i) as AssetKind, id: v.slice(i + 1) }; };

type Seg = { b: ClipBlock; scene: RegisteredScene; values: Values; inputs: Values; dur: number; start: number };

/** values of a template from inputs, cached by content so the stages keep their resources while nothing changes */
function useSegments(blocks: ClipBlock[], edits: Record<string, Values>): Seg[] {
  const cache = useRef(new Map<string, Values>());
  let start = 0;
  const used = new Set<string>();
  const segs = blocks.flatMap(b => {
    const scene = sceneById(b.sceneId);
    if (!scene) return [];
    const inputs = { ...b.auto, ...edits[b.key] };
    const v = defaultValues(scene.config);
    for (const k of Object.keys(v)) if (k in inputs) v[k] = inputs[k];
    const ck = b.sceneId + '\u0000' + JSON.stringify(v);
    used.add(ck);
    let values = cache.current.get(ck);
    if (!values) { values = v; cache.current.set(ck, values); }
    const dur = Math.max(1 / FPS, Math.round(durationOf(scene, values) * FPS) / FPS);
    const s = { b, scene, values, inputs, dur, start };
    start += dur;
    return [s];
  });
  for (const k of [...cache.current.keys()]) if (!used.has(k)) cache.current.delete(k);
  return segs;
}

/** one block's canvas, always mounted (resources stay loaded); only the block under the playhead is shown and redrawn */
const SegStage = memo(function SegStage({ scene, values, t, active }: { scene: RegisteredScene; values: Values; t: number; active: boolean }) {
  const res = useSceneResources(scene, values);
  return (
    <div className="cb-stage" style={{ visibility: active ? 'visible' : 'hidden' }}>
      <CanvasStage scene={scene} t={t} values={values} images={res.images} videos={res.videos} ready={res.ready} />
    </div>
  );
});

/** a template card of the browser: its poster frame with the template's own sample inputs */
const TemplateCard = memo(function TemplateCard({ scene, kind, onAdd }: { scene: RegisteredScene; kind: SceneKind; onAdd: () => void }) {
  const values = useRef(defaultValues(scene.config)).current, res = useSceneResources(scene, values);
  return (
    <button className="cb-tcard" onClick={onAdd} draggable title="Bấm để thêm vào cuối timeline, hoặc kéo vào timeline"
      onDragStart={e => { e.dataTransfer.setData(TEMPLATE_MIME, `${kind}|${scene.id}`); e.dataTransfer.effectAllowed = 'copy'; }}>
      <Fit w={scene.width} h={scene.height}>
        <CanvasStage scene={scene} t={posterOf(scene, values)} values={values} images={res.images} videos={res.videos} ready={res.ready} />
      </Fit>
      <b>{scene.title}</b>
      <span>{scene.description?.split('. ')[0]}</span>
    </button>
  );
});

/** the audio track during preview: each item plays while the playhead is inside it */
function useAudioPlayback(audio: AudioClip[], t: number, playing: boolean) {
  const els = useRef(new Map<string, HTMLAudioElement>());
  useEffect(() => {   // one element per item; dropped with the item
    const m = els.current;
    for (const a of audio) if (!m.has(a.key) || m.get(a.key)!.dataset.src !== a.url) {
      m.get(a.key)?.pause();
      const el = new Audio(a.url); el.preload = 'auto'; el.dataset.src = a.url; m.set(a.key, el);
    }
    for (const [k, el] of m) if (!audio.some(a => a.key === k)) { el.pause(); m.delete(k); }
  }, [audio]);
  useEffect(() => () => { els.current.forEach(el => el.pause()); }, []);
  useEffect(() => {
    for (const a of audio) {
      const el = els.current.get(a.key); if (!el) continue;
      const inside = playing && t >= a.start && t < a.start + a.dur;
      if (inside && el.paused) { el.currentTime = t - a.start; el.play().catch(() => {}); }
      else if (inside && Math.abs(el.currentTime - (t - a.start)) > .3) el.currentTime = t - a.start;   // drift / seek
      else if (!inside && !el.paused) el.pause();
    }
  }, [audio, t, playing]);
}

export function ClipBuilder(p: Props) {
  const { blocks, edits, assets, audio } = p;
  const all = useSegments(blocks, edits), F = FRAMES[p.frame];
  /** the blocks that play: templates of the clip's frame (others are shown, flagged, and skipped) */
  const segs = (() => { let s0 = 0; return all.filter(g => fitsFrame(g.scene, p.frame)).map(g => { const x = { ...g, start: s0 }; s0 += g.dur; return x; }); })();
  const total = segs.reduce((s, g) => s + g.dur, 0);
  const ofFrame = (k: SceneKind) => scenesOfKind(k).filter(sc => fitsFrame(sc, p.frame));
  const scale = Math.max(total, 1);                 // seconds across the track width
  const { t, setT, playing, setPlaying } = useClock(total || 1, false);
  const [sel, setSel] = useState<string | null>(null);
  const cur = all.find(g => g.b.key === sel) ?? null;     // null: the template browser
  const curSeg = cur ? segs.find(g => g.b.key === cur.b.key) ?? null : null;
  const atRaw = segs.findIndex(g => t < g.start + g.dur), at = atRaw < 0 ? segs.length - 1 : atRaw;
  const still = !playing && t === 0 && !!curSeg;   // nothing played yet: show the selected block's poster frame
  useAudioPlayback(audio, t, playing);

  // the selected block is gone → select the first one
  useEffect(() => { if (sel && !all.some(g => g.b.key === sel)) setSel(null); }, [sel, all]);

  /* ---------- export ---------- */
  const [exporting, setExporting] = useState<number | null>(null), [err, setErr] = useState('');
  const stop = useRef<AbortController | null>(null);
  async function exportVideo() {
    if (exporting != null || !segs.length) return;
    const ctl = new AbortController(); stop.current = ctl;
    setExporting(0); setErr(''); setPlaying(false);
    try {
      const blob = await exportClip(segs.map((g): ClipSegment => ({ sceneId: g.b.sceneId, inputs: g.inputs })), x => setExporting(x), ctl.signal,
        audio.filter(a => a.start < total).map(a => ({ url: a.url, start: a.start })));
      saveBlob(blob, `${p.fileName}.mp4`);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr('Không xuất được video: ' + ((e as Error).message || e));
    } finally { setExporting(null); stop.current = null; }
  }

  /* ---------- timeline: scrubbing ---------- */
  const track = useRef<HTMLDivElement>(null);
  const timeAt = (clientX: number) => { const r = track.current!.getBoundingClientRect(); return Math.max(0, (clientX - r.left) / r.width) * scale; };
  const scrub = (e: React.PointerEvent) => {
    setPlaying(false); setT(timeAt(e.clientX));
    const move = (ev: PointerEvent) => setT(timeAt(ev.clientX)), up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  };
  /** select a block and show its poster frame (the start of a block is often its entrance — an empty card) */
  const pick = (g: Seg) => { if (sel === g.b.key) { setSel(null); return; } setSel(g.b.key); setPlaying(false); setT(g.start + Math.min(g.dur - 1 / FPS, posterOf(g.scene, g.values))); };

  /* ---------- timeline: video track drag & drop ---------- */
  const blocksEl = useRef<HTMLDivElement>(null);
  const [dropAt, setDropAt] = useState<number | null>(null), [dragging, setDragging] = useState<string | null>(null);
  /** insertion index from the pointer: before the first block whose middle is right of it */
  const indexAt = (clientX: number) => {
    const els = [...blocksEl.current!.querySelectorAll<HTMLElement>('.cb-blk')];
    const i = els.findIndex(el => { const r = el.getBoundingClientRect(); return clientX < r.left + r.width / 2; });
    return i < 0 ? els.length : i;
  };
  const markerLeft = (i: number) => {
    const els = [...(blocksEl.current?.querySelectorAll<HTMLElement>('.cb-blk') ?? [])], box = blocksEl.current?.getBoundingClientRect();
    if (!box || !els.length) return 0;
    const r = i < els.length ? els[i].getBoundingClientRect().left - 2 : els[els.length - 1].getBoundingClientRect().right + 1;
    return r - box.left;
  };
  const onTrackOver = (e: React.DragEvent) => {
    const types = e.dataTransfer.types;
    if (!types.includes(BLOCK_MIME) && !types.includes(ASSET_MIME) && !types.includes(TEMPLATE_MIME)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = types.includes(BLOCK_MIME) ? 'move' : 'copy';
    setDropAt(indexAt(e.clientX));
  };
  const onTrackDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const i = indexAt(e.clientX); setDropAt(null);
    const key = e.dataTransfer.getData(BLOCK_MIME);
    if (key) {
      const from = blocks.findIndex(b => b.key === key);
      if (from >= 0) p.onReorder(key, i > from ? i - 1 : i);
      return;
    }
    const tpl = e.dataTransfer.getData(TEMPLATE_MIME);
    if (tpl) { const [k, id] = tpl.split('|'); p.onAdd(k as SceneKind, id, i); return; }
    const a = parseDrag(e.dataTransfer);
    if (a && a.kind !== 'audio') p.onDropAsset(a.id, i);
    else if (a?.kind === 'audio') p.onAudioAdd(a.id, Math.min(timeAt(e.clientX), Math.max(0, total - .1)));
  };

  /* ---------- timeline: audio track ---------- */
  const [audioOver, setAudioOver] = useState(false);
  const dragAudio = (e: React.PointerEvent, a: AudioClip) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const x0 = e.clientX, s0 = a.start, w = track.current!.getBoundingClientRect().width;
    const move = (ev: PointerEvent) => p.onAudioMove(a.key, Math.max(0, Math.round((s0 + (ev.clientX - x0) / w * scale) * 10) / 10));
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  };

  /* ---------- "+": pick a template ---------- */
  const [picking, setPicking] = useState<'video' | 'audio' | null>(null), pickerEl = useRef<HTMLDivElement>(null);
  const audioFile = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!picking) return;
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !pickerEl.current?.contains(e.target as Node)) setPicking(null); };
    addEventListener('pointerdown', close); addEventListener('keydown', close);
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', close); };
  }, [picking]);
  const step = scale > 90 ? 15 : scale > 40 ? 10 : 5;
  const ticks = Array.from({ length: Math.floor(scale / step) + 1 }, (_, i) => i * step);
  const pct = (s: number) => `${(s / scale) * 100}%`;
  const assetLabel = (id?: string | null) => assets.find(a => a.id === id)?.label ?? '';

  return (
    <div className="cb">
      <div className="cb-main">
        {/* inputs of the selected block */}
        <div className="cb-params">
          {!cur && (
            <div className="cb-browser">
              <div className="cb-params-h"><b>Template</b><span className="hint" style={{ margin: 0 }}>bấm để thêm vào timeline, hoặc kéo vào đúng chỗ · bấm một block để sửa</span></div>
              {KINDS.map(([k, label]) => {
                const list = ofFrame(k);
                return list.length ? (
                  <div key={k} className="cb-tgroup">
                    <div className="cb-pick-h">{label}</div>
                    <div className="cb-tgrid">{list.map(sc => <TemplateCard key={sc.id} scene={sc} kind={k} onAdd={() => p.onAdd(k, sc.id)} />)}</div>
                  </div>
                ) : null;
              })}
            </div>
          )}
          {cur && (
            <>
              <div className="cb-params-h">
                <button className="lnk" onClick={() => setSel(null)} title="Về thư viện template">← Template</button>
                <b>{cur.b.label}</b>
                <TemplateSelect kind={cur.b.kind} value={cur.b.sceneId} size={F} onChange={id => p.onTemplate(cur.b.key, id)} />
                <span className="cb-acts"><button className="lnk" onClick={() => p.onRemove(cur.b.key)}>Bỏ block</button></span>
              </div>
              {(cur.b.kind === 'step' || cur.b.kind === 'clip') && (
                <label className="cb-asset">
                  <span>Asset</span>
                  <select className="sel tpl" value={cur.b.asset ?? ''} onChange={e => p.onAsset(cur.b.key, e.target.value || null)}>
                    <option value="">{cur.b.kind === 'clip' ? 'Không dùng asset (placeholder)' : 'Không dùng asset (chỉ chữ)'}</option>
                    {(cur.b.kind === 'clip' ? ['clip'] as const : ['clip', 'image'] as const).map(k => {
                      const list = assets.filter(a => a.kind === k);
                      return list.length ? <optgroup key={k} label={k === 'clip' ? 'Đoạn clip' : 'Hình ảnh'}>{list.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</optgroup> : null;
                    })}
                  </select>
                  {!assets.some(a => a.kind !== 'audio') && <span className="hint" style={{ margin: 0 }}>Thả video quay màn hình / hình ở mục Asset</span>}
                </label>
              )}
              <div className="hint" style={{ margin: '0 0 8px' }}>
                {cur.scene.description?.split('. ')[0]} · {cur.dur.toFixed(1)}s
                {(() => { const n = editedFields(cur.b.sceneId, cur.b.auto, edits[cur.b.key] ?? {}).size; return n ? ` · ${n} input đã sửa` : ''; })()}
              </div>
              <TemplateInputs sceneId={cur.b.sceneId} auto={cur.b.auto} edits={edits[cur.b.key] ?? {}} onChange={e => p.onEdits(cur.b.key, e)} />
            </>
          )}
        </div>

        {/* the whole clip */}
        <div className="cb-view">
          {!segs.length && <div className={'cb-fit' + (p.frame === 'doc' ? ' doc' : '')}><div className="cb-empty" style={{ aspectRatio: `${F.w} / ${F.h}` }}>Clip trống · {F.label}</div></div>}
          {cur && !curSeg && <div className="notice">Template của block này là khung {cur.scene.width}×{cur.scene.height}, không hợp khung {F.label} — block bị bỏ qua khi phát và xuất. Đổi template ở trên.</div>}
          {segs.length > 0 && (
            <div className={'cb-fit' + (p.frame === 'doc' ? ' doc' : '')}>
            <Fit w={F.w} h={F.h}>
              {segs.map((g, i) => {
                const show = still ? g.b.key === curSeg!.b.key : i === at;
                const lt = still ? posterOf(g.scene, g.values) : i === at ? Math.min(g.dur, t - g.start) : 0;
                return <SegStage key={g.b.key} scene={g.scene} values={g.values} t={show ? lt : 0} active={show} />;
              })}
            </Fit>
            </div>
          )}
          <div className="cb-ctl">
            <button className="play" onClick={() => { if (!playing && t >= total - 1e-3) setT(0); setPlaying(!playing); }} title="Phát / dừng cả clip">
              {playing ? <svg viewBox="0 0 24 24" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
                : <svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg>}
            </button>
            <div className="seg cb-frame" title="Khung của clip">
              {(Object.keys(FRAMES) as FrameId[]).map(f => <button key={f} className={f === p.frame ? 'on' : ''} onClick={() => p.onFrame(f)}>{FRAMES[f].label}</button>)}
            </div>
            <div className="cb-now">
              <b>{still ? curSeg?.b.label : segs[at]?.b.label}</b>
              <span>{fmt(t)} / {fmt(total)}</span>
            </div>
            <div className="cb-exp">
              {exporting != null
                ? <>
                    <div className="prog"><i style={{ width: `${Math.round(exporting * 100)}%` }} /></div>
                    <span className="hint">{Math.round(exporting * 100)}%</span>
                    <button className="btn sec sm" onClick={() => stop.current?.abort()}>Dừng</button>
                  </>
                : <button className="btn pri" disabled={!canExportVideo() || !segs.length} onClick={exportVideo}
                    title={canExportVideo() ? 'MP4 H.264 30fps + audio, dựng từng khung — giữ tab mở' : 'Cần Chrome / Edge (WebCodecs)'}>🎬 Xuất video</button>}
            </div>
          </div>
          {err && <div className="notice">{err}</div>}
          {!canExportVideo() && <div className="hint">Trình duyệt này chưa xuất được video (cần WebCodecs) — dùng Chrome hoặc Edge bản mới.</div>}
        </div>
      </div>

      {/* timeline */}
      <div className="cb-tl">
        <div className="cb-lanes">
          <span />
          <span className="cb-lane-l">Video</span>
          <span className="cb-lane-l">Audio</span>
        </div>
        <div className="cb-track" ref={track}>
          <div className="cb-ruler" onPointerDown={scrub}>
            {ticks.map(s => <span key={s} style={{ left: pct(s) }}>{fmt(s).replace(/\.0$/, '')}</span>)}
          </div>
          <div className="cb-blocks" ref={blocksEl} onDragOver={onTrackOver} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropAt(null); }} onDrop={onTrackDrop}
            style={{ width: segs.length ? pct(total) : "100%" }}>
            {!all.length && <div className="cb-slot">Timeline trống — thêm block, hoặc kéo đoạn clip / hình từ Asset vào đây</div>}
            {all.map(g0 => { const i = segs.findIndex(x => x.b.key === g0.b.key), g = i < 0 ? g0 : segs[i], bad = i < 0; return (
              <button key={g.b.key} draggable
                className={`cb-blk k-${g.b.kind}` + (g.b.key === sel ? ' sel' : '') + (playing && i === at ? ' now' : '') + (dragging === g.b.key ? ' drag' : '') + (bad ? ' bad' : '')}
                style={bad ? { flex: '0 0 96px' } : { flexGrow: g.dur }} onClick={() => bad ? setSel(g.b.key) : pick(g)}
                title={bad ? `${g.b.label} · ${g.scene.title}: không hợp khung ${F.label} — bỏ qua` : `${g.b.label} · ${g.scene.title} · ${g.dur.toFixed(1)}s — kéo để đổi thứ tự`}
                onDragStart={e => { e.dataTransfer.setData(BLOCK_MIME, g.b.key); e.dataTransfer.effectAllowed = 'move'; setDragging(g.b.key); }}
                onDragEnd={() => { setDragging(null); setDropAt(null); }}>
                <b>{g.b.label}</b>
                <span>{g.b.asset ? assetLabel(g.b.asset) : g.scene.title}</span>
                <em>{bad ? 'không hợp khung' : `${g.dur.toFixed(1)}s`}</em>
              </button>
            ); })}
            {dropAt != null && all.length > 0 && <i className="cb-drop" style={{ left: markerLeft(dropAt) }} />}
          </div>
          <div className={'cb-audio' + (audioOver ? ' over' : '')}
            onDragOver={e => { if (e.dataTransfer.types.includes(ASSET_MIME)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setAudioOver(true); } }}
            onDragLeave={() => setAudioOver(false)}
            onDrop={e => { e.preventDefault(); setAudioOver(false); const a = parseDrag(e.dataTransfer); if (a?.kind === 'audio') p.onAudioAdd(a.id, Math.round(timeAt(e.clientX) * 10) / 10); }}>
            {!audio.length && <span className="cb-audio-hint">Kéo audio từ Asset vào đây</span>}
            {audio.map(a => (
              <div key={a.key} className={'cb-aud' + (a.start + a.dur > total ? ' cut' : '')} style={{ left: pct(a.start), width: pct(a.dur) }}
                onPointerDown={e => dragAudio(e, a)} title={`${a.label} · bắt đầu ${fmt(a.start)} · dài ${fmt(a.dur)} — kéo để dời`}>
                <span>♪ {a.label}</span>
                <button onClick={() => p.onAudioRemove(a.key)} title="Bỏ khỏi timeline">✕</button>
              </div>
            ))}
          </div>
          <i className="cb-head" style={{ left: pct(t) }} onPointerDown={scrub} />
          {total < scale && <div className="cb-past" style={{ left: pct(total) }} />}
        </div>
        <div className="cb-adds" ref={pickerEl}>
          <span />
          <div className="cb-add-w">
            <button className={'cb-add' + (picking === 'video' ? ' on' : '')} onClick={() => setPicking(v => v === 'video' ? null : 'video')} title="Thêm block — chọn template" aria-label="Thêm block">+</button>
            {picking === 'video' && (
              <div className="cb-pick" role="menu">
                {KINDS.map(([k, label]) => {
                  const list = ofFrame(k);
                  return list.length ? (
                    <div key={k} className="cb-pick-g">
                      <div className="cb-pick-h">{label}</div>
                      {list.map(sc => (
                        <button key={sc.id} role="menuitem" onClick={() => { p.onAdd(k, sc.id); setPicking(null); }}>
                          <b>{sc.title}</b>
                          <span>{sc.description?.split('. ')[0]}</span>
                        </button>
                      ))}
                    </div>
                  ) : null;
                })}
              </div>
            )}
          </div>
          <div className="cb-add-w">
            <button className={'cb-add aud' + (picking === 'audio' ? ' on' : '')} onClick={() => setPicking(v => v === 'audio' ? null : 'audio')} title="Thêm audio — chọn file" aria-label="Thêm audio">+</button>
            {picking === 'audio' && (
              <div className="cb-pick" role="menu">
                <div className="cb-pick-g">
                  <div className="cb-pick-h">Audio trong Asset</div>
                  {!p.audioAssets.length && <div className="cb-pick-empty">Chưa có audio — tải file bên dưới hoặc thả vào mục Asset.</div>}
                  {p.audioAssets.map(a => (
                    <button key={a.id} role="menuitem" onClick={() => { p.onAudioAdd(a.id); setPicking(null); }}>
                      <b>♪ {a.label}</b>
                      <span>Đặt sau audio cuối trên track</span>
                    </button>
                  ))}
                </div>
                <div className="cb-pick-g">
                  <button role="menuitem" onClick={() => audioFile.current?.click()}>
                    <b>⬆ Tải file audio…</b>
                    <span>.mp3 .m4a .wav — thêm vào Asset và đặt lên track</span>
                  </button>
                </div>
                <input ref={audioFile} type="file" accept="audio/*" multiple hidden
                  onChange={e => { if (e.target.files?.length) p.onAudioFiles(e.target.files); e.target.value = ''; setPicking(null); }} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
