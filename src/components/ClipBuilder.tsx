/* The studio (the whole page): the final clip as blocks of templates the user puts together, plus an audio track.
   Top bar: frame of the clip, export · left, Resources: tab Preset (ready-made timelines by kind of content: names as
   in the Template tab, the picked one played whole under the list — PresetList / PresetBox), tab Template (names; click → preview under the list, drag /
   double-click → add), tab Asset (`assetPanel`, from App: drop files, split recordings, the asset list) and tab Library
   (the pictures of public/library: drag onto an image input or the video track) ·
   centre, Preview: the whole clip played block after block (canvas versions, as exported) with the audio, Ask AI at its bottom right ·
   right, Inspector: the selected block (template, asset, fields) · bottom: the timeline —
     video track: blocks side by side, as long as they last; drag a block to reorder, drop a clip / image asset to add a
                  step block there
     audio track: audio items at their start time; drag to move, drop an audio asset to add one, click → its volume and
     speed in the Inspector
   Values of a block = template defaults < what the page passes (`auto`) < the user's edits < the clip-wide fields
   (`shared` fields: logo, colour set… — one value for every block). */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { sceneById, scenesOfKind, tagOf } from '../scenes/_kit/registry';
import { CanvasStage, Fit, useClock, useSceneResources } from '../scenes/_kit/stage';
import { accepts, defaultValues, durationOf, posterOf, type RegisteredScene, type SceneKind, type Values } from '../scenes/_kit/types';
import { AUDIO_SPEED, FPS, VOLUME, canExportVideo, clampAudioSpeed, clampVolume, exportClip, type ClipSegment } from '../lib/exportVideo';
import { saveBlob } from '../lib/screenshots';
import { TemplateInputs, autoValues } from './TemplateInputs';
import { LibraryPanel, setLibraryFilter } from './LibraryPanel';
import { KIND_VI, PresetList, presetRows, usePresetApply } from './PresetPanel';
import { PRESETS, type Preset } from '../presets';
import { AskAI } from './AskAI';
import { LEAVE_KEY } from '../scenes/_kit/leave';
import { GroupHead, useCollapsed } from './Collapse';
import { coachTips, onCoachShow, publishTips } from '../coach';
import '../scenes/_kit/scenes.css';

/** speed: how fast the block's animation plays (×2 = twice as fast, half as long) · transition: its template's exit at the end (off by default) */
export type ClipBlock = { key: string; kind: SceneKind; label: string; sceneId: string; auto: Values; asset?: string | null; speed?: number; transition?: boolean };
export type AssetKind = 'clip' | 'image' | 'audio';
export type AssetRef = { id: string; label: string; kind: AssetKind };
/** an item of the audio track */
/** dur: on the clip (the file's length / speed) */
export type AudioClip = { key: string; asset: string; label: string; url: string; dur: number; start: number; volume: number; speed: number };

/** drag & drop between the asset list and the timeline: "<kind>|<id>" */
export const ASSET_MIME = 'application/x-momo-asset';
/** a template dragged from the browser: "<scene kind>|<scene id>" */
const TEMPLATE_MIME = 'application/x-momo-template';
/** the frame of the clip: every block's template must have this size */
export const FRAMES = { ngang: { w: 1920, h: 1080, label: 'Ngang 16:9' }, doc: { w: 1080, h: 1920, label: 'Dọc 9:16' }, vuong: { w: 1200, h: 1200, label: 'Vuông 1:1' } } as const;
export type FrameId = keyof typeof FRAMES;
/** exactly the frame's size */
export const sameSize = (sc: { width: number; height: number } | undefined, f: FrameId) => !!sc && sc.width === FRAMES[f].w && sc.height === FRAMES[f].h;
/** a template usable in the frame: its size (square templates have a frame of their own, vuong) */
export const fitsFrame = sameSize;
/** the first template of a kind for a frame: the clip's own before banners */
export const firstFor = <S extends { id: string; width: number; height: number }>(list: S[], f: FrameId) => {
  const ok = list.filter(sc => fitsFrame(sc, f)), rank = (sc: S) => sc.id.startsWith('banner-') ? 1 : 0;
  return [...ok].sort((a, b) => rank(a) - rank(b))[0]?.id ?? null;
};
const KINDS: [SceneKind, string][] = [['cover', 'Cover · mở đầu'], ['clip', 'Clip · video toàn khung'], ['step', 'Bước'], ['content', 'Nội dung · cảnh riêng'], ['end', 'End · kết']];
const KIND_LABEL: Record<SceneKind, string> = { cover: 'Cover', clip: 'Clip', step: 'Bước', content: 'Nội dung', end: 'End' };
const BLOCK_MIME = 'application/x-momo-block';

type Props = {
  blocks: ClipBlock[];
  edits: Record<string, Values>;
  onEdits: (key: string, e: Values) => void;
  /** clip-wide fields the user chose (logo, colour set…) */
  shared: Values;
  onShared: (v: Values) => void;
  onTemplate: (key: string, sceneId: string) => void;
  /** add a block with this template (cover → first, end → last, step → before a trailing end) */
  onAdd: (kind: SceneKind, sceneId: string, index?: number) => void;
  onRemove: (key: string) => void;
  /** move block `key` to position `index` (index in the list without it) */
  onReorder: (key: string, index: number) => void;
  /** a block stretched / squeezed on the timeline (or set in the Inspector): its animation speed */
  onSpeed: (key: string, speed: number) => void;
  /** the block's exit (templates with `leave`) switched on / off */
  onTransition: (key: string, on: boolean) => void;
  /** clip / image assets a step block can take */
  assets: AssetRef[];
  /** a clip / image asset dropped on the video track at block position `index` */
  onDropAsset: (asset: string, index: number) => void;
  /** a clip / image asset dropped onto a step / clip block: it takes that asset */
  onSetAsset: (key: string, asset: string) => void;
  /** a recording being read / split in the Asset tab (its name), for the tips */
  working: string | null;
  audio: AudioClip[];
  /** audio assets ("+" of the audio track) */
  audioAssets: AssetRef[];
  /** start omitted: after the last item of the track */
  onAudioAdd: (asset: string, start?: number) => void;
  /** audio files picked from the "+" of the audio track: into the assets and onto the track */
  onAudioFiles: (files: FileList) => void;
  onAudioMove: (key: string, start: number) => void;
  onAudioRemove: (key: string) => void;
  /** volume of an audio item, 0…2 (VOLUME) */
  onAudioVolume: (key: string, volume: number) => void;
  /** speed of an audio item, ×0.5…×2 (AUDIO_SPEED), the pitch kept */
  onAudioSpeed: (key: string, speed: number) => void;
  fileName: string;
  /** content of the Asset tab (drop zone, splitting, asset list) and the number shown on the tab */
  assetPanel: ReactNode;
  assetCount: number;
  /** a Library picture double-clicked: a step block with it */
  onLibrary: (url: string, name: string) => void;
  frame: FrameId;
  onFrame: (f: FrameId) => void;
};

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const parseDrag = (dt: DataTransfer) => { const v = dt.getData(ASSET_MIME); const i = v.indexOf('|'); return i < 0 ? null : { kind: v.slice(0, i) as AssetKind, id: v.slice(i + 1) }; };

/** values of the clip-wide fields: the user's choice, else the first block whose template has the field */
export function clipWideValues(blocks: { sceneId: string; inputs: Values }[], chosen: Values = {}): Values {
  const v = { ...chosen };
  for (const b of blocks) for (const [k, f] of Object.entries(sceneById(b.sceneId)?.config ?? {}))
    if (f.shared && !(k in v)) v[k] = b.inputs[k] ?? f.default ?? '';
  return v;
}
/** the clip-wide values a template takes (its shared fields) */
export const sharedOf = (sceneId: string, wide: Values): Values =>
  Object.fromEntries(Object.entries(sceneById(sceneId)?.config ?? {}).filter(([k, f]) => f.shared && k in wide).map(([k]) => [k, wide[k]]));

/** natural: the template's own length · speed: its playback speed · dur: its length on the timeline (natural / speed) */
type Seg = { b: ClipBlock; scene: RegisteredScene; values: Values; inputs: Values; natural: number; speed: number; dur: number; start: number };
export const SPEED = { min: .5, max: 2 };   // a block plays at ×0.5 (twice as long) … ×2 (half as long)
const clampSpeed = (s: number) => Math.round(Math.min(SPEED.max, Math.max(SPEED.min, s)) * 100) / 100;

/** values of a template from inputs, cached by content so the stages keep their resources while nothing changes */
function useSegments(blocks: ClipBlock[], edits: Record<string, Values>, wide: Values): Seg[] {
  const cache = useRef(new Map<string, Values>());
  let start = 0;
  const used = new Set<string>();
  const segs = blocks.flatMap(b => {
    const scene = sceneById(b.sceneId);
    if (!scene) return [];
    const inputs = { ...b.auto, ...edits[b.key], ...sharedOf(b.sceneId, wide) };
    const v = defaultValues(scene.config);
    for (const k of Object.keys(v)) if (k in inputs && accepts(scene.config![k], inputs[k])) v[k] = inputs[k];
    if (b.transition && scene.leave) v[LEAVE_KEY] = '1';   // its exit, switched on for this block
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

/** one block's canvas, always mounted (resources stay loaded); only the block under the playhead is shown and redrawn */
const SegStage = memo(function SegStage({ scene, values, t, active, frame }: { scene: RegisteredScene; values: Values; t: number; active: boolean; frame: { w: number; h: number } }) {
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

/** the preview at the bottom of the Template tab (under the list, never over it): the template played in a loop with its own sample inputs (+ the clip's logo / colour set) */
/** target: the block selected on the timeline — "Áp dụng cho block" makes this template its template (any kind: the block
    becomes one of this kind — "Bước n" / "Clip n" / "Cảnh n"…) */
function TemplateBox({ scene, kind, wide, onAdd, onClose, target, onApply }: { scene: RegisteredScene; kind: SceneKind; wide: Values; onAdd: () => void; onClose: () => void;
  target: { label: string; kind: SceneKind; sceneId: string } | null; onApply: () => void }) {
  const values = { ...defaultValues(scene.config), ...sharedOf(scene.id, wide) }, key = JSON.stringify(values);
  const stable = useRef({ key, values }); if (stable.current.key !== key) stable.current = { key, values };
  const v = stable.current.values, res = useSceneResources(scene, v), dur = durationOf(scene, v);
  const { t, playing, setPlaying } = useClock(dur, true);
  useEffect(() => setPlaying(true), []);   // one box per template (keyed): its resources are loaded for that template only
  return (
    <div className="cb-tbox">
      <div className={'cb-tbox-pv' + (scene.height > scene.width ? ' doc' : '')} draggable onClick={() => setPlaying(!playing)} title="Bấm để phát / dừng · kéo vào timeline để thêm đúng chỗ"
        onDragStart={e => { e.dataTransfer.setData(TEMPLATE_MIME, `${kind}|${scene.id}`); e.dataTransfer.effectAllowed = 'copy'; }}>
        <Fit w={scene.width} h={scene.height}>
          <CanvasStage scene={scene} t={t} values={v} images={res.images} videos={res.videos} ready={res.ready} />
        </Fit>
      </div>
      <div className="cb-tbox-i">
        <b title={scene.title}><span className="nm">{scene.title}</span>{tagOf(scene) && <em className={scene.beta ? 'tag-new tag-beta' : 'tag-new'}>{tagOf(scene)}</em>}<button className="lnk asset-x" onClick={onClose} title="Đóng xem trước">✕</button></b>
        <span>{dur.toFixed(1)}s</span>
      </div>
      <div className="cb-tbox-acts">
        <button className="btn pri sm" data-coach="tpl-add" onClick={onAdd}>+ Thêm vào timeline</button>
        {(() => {
          const why = !target ? 'Chọn một block trên timeline trước' : target.sceneId === scene.id ? `${target.label} đang dùng template này` : '';
          return <button className="btn sm" data-coach="tpl-apply" disabled={!!why} onClick={onApply}
            title={why || `Đổi template của ${target!.label} sang template này (giữ chữ, hình đã nhập ở các ô trùng tên${target!.kind !== kind ? ` · block thành loại ${KIND_LABEL[kind]}, asset của nó vẫn giữ: đổi lại là có lại` : ''})`}>
            Áp dụng cho {target ? target.label : 'block'}</button>;
        })()}
      </div>
    </div>
  );
}

/** the preview at the bottom of the Preset tab: the preset's whole timeline played in a loop, block after block (one
    canvas per block, only the one under the playhead drawn — as the clip preview), in the clip's colour set; its
    blocks in order with the playhead; "Dùng" / "Nối thêm" */
function PresetBox({ preset, shared, frame, count, onClose }: { preset: Preset; shared: Values; frame: FrameId; count: number; onClose: () => void }) {
  const key = JSON.stringify(shared), rows = useMemo(() => presetRows(preset, shared), [preset, key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const F = FRAMES[preset.frame], total = rows.reduce((s, r) => s + r.dur, 0) || 1;
  const { t, playing, setPlaying } = useClock(total, true);
  useEffect(() => setPlaying(true), []);   // one box per preset (keyed): the resources of its blocks only
  const atRaw = rows.findIndex(r => t < r.start + r.dur), at = atRaw < 0 ? rows.length - 1 : atRaw;
  const { apply, busy, msg } = usePresetApply(count), other = preset.frame !== frame;
  return (
    <div className="cb-tbox">
      <div className={'cb-tbox-pv' + ' ' + preset.frame} onClick={() => setPlaying(!playing)} title="Bấm để phát / dừng">
        <Fit w={F.w} h={F.h}>
          {rows.map((r, i) => (
            <SegStage key={i + '|' + r.scene.id} scene={r.scene} values={r.values} t={i === at ? Math.min(r.natural, (t - r.start) * r.speed) : 0} active={i === at} frame={F} />
          ))}
        </Fit>
      </div>
      <div className="pre-seq">
        {rows.map((r, i) => {
          const kind = r.scene.kind ?? 'content';
          return <i key={i} className={`k-${kind}${i === at ? ' on' : ''}`} style={{ flexGrow: Math.max(1, r.dur) }} title={`${KIND_VI[kind] ?? kind}: ${r.scene.title} · ${r.dur.toFixed(1)}s`} />;
        })}
        <b className="pre-head" style={{ left: `${(t / total) * 100}%` }} />
      </div>
      <div className="cb-tbox-i">
        <b title={preset.title}><span className="nm">{preset.title}</span><em className="pre-frame">{F.label}</em><button className="lnk asset-x" onClick={onClose} title="Đóng xem thử">✕</button></b>
        <span>{rows.length} block · {total.toFixed(1)}s</span>
      </div>
      <div className="pre-act">
        <button className="btn pri sm" data-coach="preset-use" disabled={!!busy} onClick={() => apply(preset, 'replace')} title={`Sao chép preset thành timeline (thay timeline hiện có)${other ? `, đổi khung clip sang ${F.label}` : ''}`}>{busy ? 'Đang đặt…' : 'Dùng'}</button>
        <button className="btn sec sm" disabled={!!busy || other} onClick={() => apply(preset, 'append')} title={other ? `Preset khung ${F.label} — chỉ nối thêm vào clip cùng khung` : 'Sao chép các block của preset vào cuối timeline (trước block end)'}>Nối thêm</button>
      </div>
      {msg?.id === preset.id && <div className={'hint pre-msg' + (msg.error ? ' err' : '')}>{msg.text}</div>}
    </div>
  );
}

/** the audio track during preview: each item plays while the playhead is inside it, through a gain node (its volume,
    above 1 too — an <audio> element stops at 1) */
function useAudioPlayback(audio: AudioClip[], t: number, playing: boolean) {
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
  useEffect(() => () => { els.current.forEach(({ el }) => el.pause()); ctx.current?.close(); }, []);
  useEffect(() => { if (playing) ctx.current?.resume(); }, [playing]);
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

export function ClipBuilder(p: Props) {
  const { blocks, edits, assets, audio } = p;
  const wide = clipWideValues(blocks.map(b => ({ sceneId: b.sceneId, inputs: b.auto })), p.shared);
  const all = useSegments(blocks, edits, wide), F = FRAMES[p.frame];
  /** the blocks that play: templates of the clip's frame (others are shown, flagged, and skipped) */
  const segs = (() => { let s0 = 0; return all.filter(g => fitsFrame(g.scene, p.frame)).map(g => { const x = { ...g, start: s0 }; s0 += g.dur; return x; }); })();
  const total = segs.reduce((s, g) => s + g.dur, 0);
  const ofFrame = (k: SceneKind) => scenesOfKind(k).filter(sc => fitsFrame(sc, p.frame));
  const scale = Math.max(total, 1);                 // seconds across the track width
  const { t, setT, playing, setPlaying } = useClock(total || 1, false);
  const [sel, setSel] = useState<string | null>(null), [selAud, setSelAud] = useState<string | null>(null);   // a block · an audio item
  /** template picked in the browser: shown in the preview under the list */
  const [tpl, setTpl] = useState<{ kind: SceneKind; id: string } | null>(null);
  const [preset, setPreset] = useState<string | null>(null), presetDef = PRESETS.find(x => x.id === preset) ?? null;   // preset picked: plays under the list
  const tplScene = tpl && fitsFrame(sceneById(tpl.id), p.frame) ? sceneById(tpl.id)! : null;
  const cur = all.find(g => g.b.key === sel) ?? null;     // null: the template browser
  const curSeg = cur ? segs.find(g => g.b.key === cur.b.key) ?? null : null;
  const atRaw = segs.findIndex(g => t < g.start + g.dur), at = atRaw < 0 ? segs.length - 1 : atRaw;
  const still = !playing && t === 0 && !!curSeg;   // nothing played yet: show the selected block's poster frame
  useAudioPlayback(audio, t, playing);
  /** inputs of a block changed: its clip-wide fields go to the whole clip, the rest stays on the block */
  const setInputs = (b: ClipBlock, e: Values) => {
    const cfg = sceneById(b.sceneId)?.config ?? {}, base = autoValues(b.sceneId, b.auto), own: Values = {}, next = { ...p.shared };
    for (const [k, v] of Object.entries(e)) if (!cfg[k]?.shared) own[k] = v;
    for (const [k, f] of Object.entries(cfg)) if (f.shared) next[k] = e[k] ?? base[k];
    p.onEdits(b.key, own); p.onShared(next);
  };
  const sharedLabels = (sceneId: string) => Object.values(sceneById(sceneId)?.config ?? {}).filter(f => f.shared).map(f => f.label.split(' (')[0]);

  // the clip got shorter (block removed, other frame) → playhead back inside it
  useEffect(() => { if (t > total) setT(total); }, [t, total]);   // eslint-disable-line react-hooks/exhaustive-deps
  // the selected block is gone → select the first one
  useEffect(() => { if (sel && !all.some(g => g.b.key === sel)) setSel(null); }, [sel, all]);
  useEffect(() => { if (sel) setSelAud(null); }, [sel]);
  useEffect(() => { if (selAud && !audio.some(a => a.key === selAud)) setSelAud(null); }, [selAud, audio]);

  /* ---------- export ---------- */
  const [exporting, setExporting] = useState<number | null>(null), [err, setErr] = useState('');
  const clipSig = JSON.stringify([p.frame, segs.map(g => [g.b.sceneId, g.values, g.speed]), audio.map(a => [a.asset, a.start, a.volume, a.speed])]);
  const [exported, setExported] = useState('');   // clipSig of the last export: no "Xuất video" tip until it changes
  const [previewed, setPreviewed] = useState('');   // clipSig last played in the preview: the tip moves on to "Xuất video"
  useEffect(() => { if (playing) setPreviewed(clipSig); }, [playing, clipSig]);
  const stop = useRef<AbortController | null>(null);
  async function exportVideo() {
    if (exporting != null || !segs.length) return;
    const ctl = new AbortController(); stop.current = ctl;
    setExporting(0); setErr(''); setPlaying(false);
    try {
      const blob = await exportClip(segs.map((g): ClipSegment => ({ sceneId: g.b.sceneId, inputs: g.inputs, speed: g.speed, transition: !!g.b.transition })), x => setExporting(x), ctl.signal,
        audio.filter(a => a.start < total).map(a => ({ url: a.url, start: a.start, volume: a.volume, speed: a.speed })), { w: F.w, h: F.h });
      saveBlob(blob, `${p.fileName}.mp4`); setExported(clipSig);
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
  const pick = (g: Seg) => { if (sel === g.b.key) { setSel(null); return; } setSel(g.b.key); setPlaying(false); setT(g.start + Math.min(g.dur - 1 / FPS, posterOf(g.scene, g.values) / g.speed)); };

  /* ---------- timeline: video track drag & drop ---------- */
  const blocksEl = useRef<HTMLDivElement>(null);
  const [dropAt, setDropAt] = useState<number | null>(null), [dragging, setDragging] = useState<string | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);   // a block an asset / a template would go into
  /** over the middle of a block: an asset into a step / clip block, a template (any kind) becomes its template
      (the edges: a new block there) */
  const blockAt = (e: React.DragEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.cb-blk'), key = el?.dataset.key, types = e.dataTransfer.types;
    const b = key ? blocks.find(x => x.key === key) : null;
    if (!el || !b) return null;
    const fits = types.includes(ASSET_MIME) ? b.kind === 'step' || b.kind === 'clip' : types.includes(TEMPLATE_MIME);
    const r = el.getBoundingClientRect();
    return fits && Math.abs(e.clientX - (r.left + r.width / 2)) < r.width * .3 ? b.key : null;
  };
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
    const on = blockAt(e);
    setDropOn(on); setDropAt(on ? null : indexAt(e.clientX));
  };
  const onTrackDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const i = indexAt(e.clientX), on = blockAt(e); setDropAt(null); setDropOn(null);
    const key = e.dataTransfer.getData(BLOCK_MIME);
    if (key) {
      const from = blocks.findIndex(b => b.key === key);
      if (from >= 0) p.onReorder(key, i > from ? i - 1 : i);
      return;
    }
    const tpl = e.dataTransfer.getData(TEMPLATE_MIME);
    if (tpl) { const [k, id] = tpl.split('|'); if (on) p.onTemplate(on, id); else p.onAdd(k as SceneKind, id, i); return; }
    const a = parseDrag(e.dataTransfer), into = on ? blocks.find(b => b.key === on) : null;
    if (a && into && (a.kind === 'clip' || into.kind === 'step')) p.onSetAsset(into.key, a.id);   // a picture fits a step block only
    else if (a && a.kind !== 'audio') p.onDropAsset(a.id, i);
    else if (a?.kind === 'audio') p.onAudioAdd(a.id, Math.min(timeAt(e.clientX), Math.max(0, total - .1)));
  };

  /* ---------- timeline: stretch / squeeze a block (its right edge) = slower / faster animation ---------- */
  const resize = (e: React.PointerEvent, g: Seg) => {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, pxPerS = track.current!.getBoundingClientRect().width / scale, d0 = g.dur;   // px per second at the start
    setPlaying(false);
    const move = (ev: PointerEvent) => p.onSpeed(g.b.key, clampSpeed(g.natural / Math.max(1 / FPS, d0 + (ev.clientX - x0) / pxPerS)));
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  };

  /* ---------- timeline: audio track ---------- */
  const [audioOver, setAudioOver] = useState(false);
  const curAud = audio.find(a => a.key === selAud) ?? null;
  const dragAudio = (e: React.PointerEvent, a: AudioClip) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const x0 = e.clientX, s0 = a.start, w = track.current!.getBoundingClientRect().width;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - x0) > 3) moved = true;
      if (moved) p.onAudioMove(a.key, Math.max(0, Math.round((s0 + (ev.clientX - x0) / w * scale) * 10) / 10));
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      if (!moved) { setSel(null); setSelAud(k => k === a.key ? null : a.key); }   // a click: select it (its volume in the Inspector)
    };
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

  const [tab, setTab] = useState<'preset' | 'template' | 'asset' | 'library'>('asset');
  const [framePicked, setFramePicked] = useState(false);   // the user chose the frame (first tip until then)
  const groupOpen = useCollapsed();
  const sharedL = cur ? sharedLabels(cur.b.sceneId) : [];

  /* ---------- "Bước tiếp theo" (coach.ts): the tips from the clip as it is ---------- */
  const tips = coachTips({
    frameLabel: F.label, total, working: p.working, shared: p.shared, exported: exported === clipSig, previewed: previewed === clipSig,
    tab, preset: presetDef?.title ?? null, template: tplScene?.title ?? null, selected: sel, framePicked: framePicked || all.length > 0,
    blocks: all.map(g => ({ key: g.b.key, label: g.b.label, kind: g.b.kind, scene: g.scene, values: g.values, asset: g.b.asset ?? null, fits: segs.some(x => x.b.key === g.b.key) })),
    clips: assets.filter(a => a.kind === 'clip'), images: assets.filter(a => a.kind === 'image').length,
  });
  const tipsKey = JSON.stringify(tips);
  useEffect(() => publishTips(tips), [tipsKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onCoachShow(s => {
    if (s.library) { setLibraryFilter({ q: s.library.q ?? '', topic: s.library.topic ?? '' }); setTab('library'); }
    if (s.tab) setTab(s.tab);
    if (s.select) { setSel(s.select); setSelAud(null); }
  }), []);

  return (
    <div className="studio">
      {/* top bar: brand · frame of the clip · export */}
      <header className="st-bar">
        <img src="/momo/studio/icon.svg" alt="" />
        <h1>MoMo Studio<span>Dựng clip siêu nhanh</span></h1>
        <div className="seg cb-frame" title="Khung của clip" data-coach="frame">
          {(Object.keys(FRAMES) as FrameId[]).map(f => <button key={f} className={f === p.frame ? 'on' : ''} onClick={() => { p.onFrame(f); setFramePicked(true); }}>{FRAMES[f].label}</button>)}
        </div>
        <a className="st-lic" href="/THIRD_PARTY_NOTICES.txt" target="_blank" rel="noreferrer" title="Thư viện mã nguồn mở dùng trong app và giấy phép của chúng">Giấy phép</a>
        <div className="cb-exp">
          {exporting != null
            ? <>
                <div className="prog"><i style={{ width: `${Math.round(exporting * 100)}%` }} /></div>
                <span className="hint">{Math.round(exporting * 100)}%</span>
                <button className="btn sec sm" onClick={() => stop.current?.abort()}>Dừng</button>
              </>
            : <button className="btn pri sm" data-coach="export" disabled={!canExportVideo() || !segs.length} onClick={exportVideo}
                title={canExportVideo() ? 'MP4 H.264 30fps + audio, dựng từng khung — giữ tab mở' : 'Cần Chrome / Edge (WebCodecs)'}>🎬 Xuất video</button>}
        </div>
      </header>

      {/* resources: templates · assets */}
      <aside className="st-panel st-res">
        <div className="st-tabs">
          <button data-coach="tab-preset" className={tab === 'preset' ? 'on' : ''} onClick={() => setTab('preset')} title="Bộ timeline dựng sẵn theo loại nội dung">Preset</button>
          <button data-coach="tab-template" className={tab === 'template' ? 'on' : ''} onClick={() => setTab('template')}>Template</button>
          <button data-coach="tab-asset" className={tab === 'asset' ? 'on' : ''} onClick={() => setTab('asset')}>Asset{p.assetCount ? <em>{p.assetCount}</em> : null}</button>
          <button data-coach="tab-library" className={tab === 'library' ? 'on' : ''} onClick={() => setTab('library')}>Library</button>
        </div>
        {tab === 'template' && (
          <div className="st-panel-b cb-browser">
            <div className="hint" style={{ margin: 0 }}>Bấm để xem trước · kéo vào timeline (hoặc bấm đúp) để thêm · chỉ hiện template của khung {F.label}</div>
            {KINDS.map(([k, label]) => {
              const list = ofFrame(k);
              return list.length ? (
                <div key={k} className="cb-tgroup">
                  <GroupHead label={label} count={list.length} open={groupOpen.isOpen(k)} onToggle={() => groupOpen.toggle(k)} />
                  {groupOpen.isOpen(k) && <div className="cb-tnames">{list.map(sc => (
                    <button key={sc.id} className={tplScene?.id === sc.id ? 'on' : ''} draggable title={`${sc.title}${sc.description ? ' — ' + sc.description.split('. ')[0] : ''}`}
                      onClick={() => setTpl({ kind: k, id: sc.id })}
                      onDoubleClick={() => p.onAdd(k, sc.id)}
                      onDragStart={e => { e.dataTransfer.setData(TEMPLATE_MIME, `${k}|${sc.id}`); e.dataTransfer.effectAllowed = 'copy'; }}><span className="nm">{sc.title}</span>{tagOf(sc) && <em className={sc.beta ? 'tag-new tag-beta' : 'tag-new'}>{tagOf(sc)}</em>}</button>
                  ))}</div>}
                </div>
              ) : null;
            })}
          </div>
        )}
        {/* the preview area is always there (fixed height): opening a preview never moves the list under the pointer */}
        {tab === 'template' && (tplScene && tpl
          ? <TemplateBox key={tplScene.id} scene={tplScene} kind={tpl.kind} wide={wide} onAdd={() => p.onAdd(tpl.kind, tplScene.id)} onClose={() => setTpl(null)}
              target={cur && { label: cur.b.label, kind: cur.b.kind, sceneId: cur.b.sceneId }} onApply={() => cur && p.onTemplate(cur.b.key, tplScene.id)} />
          : <div className="cb-tbox empty"><span className="hint">Bấm tên một template để xem trước ở đây.</span></div>)}
        {tab === 'asset' && <div className="st-panel-b">{p.assetPanel}</div>}
        {tab === 'library' && <div className="st-panel-b"><LibraryPanel onAdd={p.onLibrary} /></div>}
        {tab === 'preset' && <div className="st-panel-b cb-browser" data-coach="preset-list"><PresetList frame={p.frame} selected={preset} onPick={setPreset} /></div>}
        {tab === 'preset' && (presetDef
          ? <PresetBox key={presetDef.id} preset={presetDef} shared={p.shared} frame={p.frame} count={p.blocks.length} onClose={() => setPreset(null)} />
          : <div className="cb-tbox empty"><span className="hint">Bấm tên một preset để xem thử cả timeline ở đây.</span></div>)}
      </aside>

      {/* preview: the whole clip, as exported */}
      <main className="st-panel st-pv">
        <div className="st-pv-stage">
          {!segs.length && <div className={'cb-fit' + ' ' + p.frame}><div className="cb-empty" style={{ aspectRatio: `${F.w} / ${F.h}` }}>Clip trống · {F.label}<br /><span className="hint">Kéo template hoặc asset vào timeline</span></div></div>}
          {segs.length > 0 && (
            <div className={'cb-fit' + ' ' + p.frame}>
              <Fit w={F.w} h={F.h}>
                {segs.map((g, i) => {
                  const show = still ? g.b.key === curSeg!.b.key : i === at;
                  const lt = still ? posterOf(g.scene, g.values) : i === at ? Math.min(g.natural, (t - g.start) * g.speed) : 0;   // the template's own time
                  return <SegStage key={g.b.key + '|' + g.b.sceneId} scene={g.scene} values={g.values} t={show ? lt : 0} active={show} frame={F} />;
                })}
              </Fit>
            </div>
          )}
        </div>
        {cur && !curSeg && <div className="notice">Template của block này là khung {cur.scene.width}×{cur.scene.height}, không hợp khung {F.label} — block bị bỏ qua khi phát và xuất. Đổi template: chọn một template khung {F.label} ở tab Template rồi bấm Áp dụng (hoặc kéo thả vào giữa block).</div>}
        {err && <div className="notice">{err}</div>}
        {!canExportVideo() && <div className="hint">Trình duyệt này chưa xuất được video (cần WebCodecs) — dùng Chrome hoặc Edge bản mới.</div>}
        <div className="cb-ctl">
          <button className="play" data-coach="play" onClick={() => { if (!playing && t >= total - 1e-3) setT(0); setPlaying(!playing); }} title="Phát / dừng cả clip">
            {playing ? <svg viewBox="0 0 24 24" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
              : <svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg>}
          </button>
          <div className="cb-now">
            <b>{(still ? curSeg?.b.label : segs[at]?.b.label) ?? '—'}</b>
            <span>{fmt(t)} / {fmt(total)}</span>
          </div>
          {/* Ask AI (+ the "Bước tiếp theo" bubble above it): bottom right of the preview */}
          <span className="sp" />
          <AskAI frame={p.frame} />
        </div>
      </main>

      {/* inspector: inputs of the selected block */}
      <aside className="st-panel st-insp">
        {!cur && curAud && (
          <>
            <div className="st-panel-h">
              <b>♪ Audio</b>
              <span className="cb-acts">
                <button className="lnk" onClick={() => p.onAudioRemove(curAud.key)}>Bỏ khỏi timeline</button>
                <button className="lnk" onClick={() => setSelAud(null)} title="Bỏ chọn">✕</button>
              </span>
            </div>
            <div className="st-panel-b">
              <div className="hint" style={{ margin: '0 0 8px' }}>{curAud.label} · bắt đầu {fmt(curAud.start)} · dài {fmt(curAud.dur)}{curAud.start + curAud.dur > total ? ' · bị cắt ở cuối clip' : ''}</div>
              <label className="cb-asset cb-speedrow">
                <span>Âm lượng</span>
                <input type="range" min={VOLUME.min} max={VOLUME.max} step={.05} value={curAud.volume}
                  onChange={e => p.onAudioVolume(curAud.key, clampVolume(+e.target.value))} />
                <b>{Math.round(curAud.volume * 100)}%</b>
                {curAud.volume !== 1 && <button className="lnk" onClick={() => p.onAudioVolume(curAud.key, 1)}>100%</button>}
              </label>
              <label className="cb-asset cb-speedrow">
                <span>Tốc độ</span>
                <input type="range" min={Math.log2(AUDIO_SPEED.min)} max={Math.log2(AUDIO_SPEED.max)} step={.01} value={Math.log2(curAud.speed)}
                  onChange={e => p.onAudioSpeed(curAud.key, clampAudioSpeed(2 ** Number(e.target.value)))} />
                <b>×{curAud.speed}</b>
                {curAud.speed !== 1 && <button className="lnk" onClick={() => p.onAudioSpeed(curAud.key, 1)}>×1</button>}
              </label>
              <div className="hint" style={{ margin: '4px 0 0' }}>Âm lượng: 0% = tắt tiếng · 100% = như file gốc · tối đa 200%. Tốc độ ×0,5 – ×2, giữ nguyên cao độ giọng (dài {fmt(curAud.dur * curAud.speed)} → {fmt(curAud.dur)}). Áp dụng khi xem trước và khi xuất video.</div>
            </div>
          </>
        )}
        {!cur && !curAud && (
          <div className="st-panel-b st-insp-empty">
            <b>Inspector</b>
            <span className="hint">Bấm một block trên timeline để đổi template, chọn asset và sửa input · bấm một audio để chỉnh âm lượng, tốc độ.</span>
            {all.length > 0 && <span className="hint">{all.length} block · {fmt(total)} · {F.label}</span>}
          </div>
        )}
        {cur && (
          <>
            <div className="st-panel-h">
              <b>{cur.b.label}</b>
              <span className="cb-insp-tpl" data-coach="insp-template" title={`${cur.scene.title} · ${cur.dur.toFixed(1)}s — đổi template: chọn template ở tab Template rồi bấm Áp dụng, hoặc kéo template thả vào giữa block`}>{cur.scene.title}</span>
              <span className="cb-acts">
                <button className="lnk" onClick={() => p.onRemove(cur.b.key)}>Bỏ block</button>
                <button className="lnk" onClick={() => setSel(null)} title="Bỏ chọn block">✕</button>
              </span>
            </div>
            <TemplateInputs sceneId={cur.b.sceneId} auto={cur.b.auto} edits={{ ...edits[cur.b.key], ...sharedOf(cur.b.sceneId, wide) }} onChange={e => setInputs(cur.b, e)}
                overall={<div className="insp-overall">
                  <label className="cb-asset cb-speedrow">
                    <span>Tốc độ</span>
                    <input type="range" min={Math.log2(SPEED.min)} max={Math.log2(SPEED.max)} step={.01} value={Math.log2(cur.speed)}
                      onChange={e => p.onSpeed(cur.b.key, clampSpeed(2 ** Number(e.target.value)))} />
                    <b>×{cur.speed}</b>
                    {cur.speed !== 1 && <button className="lnk" onClick={() => p.onSpeed(cur.b.key, 1)}>×1</button>}
                  </label>
                  {cur.scene.leave && (
                    <label className="cb-asset cb-check">
                      <span>Chuyển cảnh</span>
                      <input type="checkbox" checked={!!cur.b.transition} onChange={e => p.onTransition(cur.b.key, e.target.checked)} />
                      <em>{cur.scene.leave === 'text' ? 'chữ rời đi rồi tối dần ở cuối' : 'tối dần ở cuối'}</em>
                    </label>
                  )}
                  {sharedL.length > 0 && <div className="hint" style={{ margin: 0 }}>{sharedL.join(', ')}: dùng chung cả clip — đổi ở đây thì mọi block đổi theo.</div>}
                </div>} />
          </>
        )}
      </aside>

      {/* timeline */}
      <div className="st-panel cb-tl">
        <div className="cb-lanes">
          <span />
          <span className="cb-lane-l">Video</span>
          <span className="cb-lane-l">Audio</span>
        </div>
        <div className="cb-track" ref={track}>
          <div className="cb-ruler" onPointerDown={scrub}>
            {ticks.map(s => <span key={s} style={{ left: pct(s) }}>{fmt(s).replace(/\.0$/, '')}</span>)}
          </div>
          <div className="cb-blocks" ref={blocksEl} onDragOver={onTrackOver} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) { setDropAt(null); setDropOn(null); } }} onDrop={onTrackDrop} data-coach="timeline"
            style={{ width: segs.length ? pct(total) : "100%" }}>
            {!all.length && <div className="cb-slot">Timeline trống — thêm block, hoặc kéo đoạn clip / hình từ Asset vào đây</div>}
            {all.map(g0 => { const i = segs.findIndex(x => x.b.key === g0.b.key), g = i < 0 ? g0 : segs[i], bad = i < 0; return (
              <button key={g.b.key} draggable data-key={g.b.key} data-coach={`block:${g.b.key}`}
                className={`cb-blk k-${g.b.kind}` + (g.b.key === sel ? ' sel' : '') + (playing && i === at ? ' now' : '') + (dragging === g.b.key ? ' drag' : '') + (bad ? ' bad' : '') + (dropOn === g.b.key ? ' into' : '')}
                style={bad ? { flex: '0 0 96px' } : { flexGrow: g.dur }} onClick={() => bad ? setSel(g.b.key) : pick(g)}
                title={bad ? `${g.b.label} · ${g.scene.title}: không hợp khung ${F.label} — bỏ qua` : `${g.b.label} · ${g.scene.title} · ${g.dur.toFixed(1)}s${g.speed !== 1 ? ` (×${g.speed})` : ''} — kéo để đổi thứ tự, kéo mép phải để co giãn${g.b.kind === 'step' || g.b.kind === 'clip' ? ' · thả đoạn clip / hình lên giữa block để gắn vào' : ''}`}
                onDragStart={e => { e.dataTransfer.setData(BLOCK_MIME, g.b.key); e.dataTransfer.effectAllowed = 'move'; setDragging(g.b.key); }}
                onDragEnd={() => { setDragging(null); setDropAt(null); }}>
                <b>{g.b.label}</b>
                <span>{g.b.asset ? assetLabel(g.b.asset) : g.scene.title}</span>
                <em>{bad ? 'không hợp khung' : `${g.dur.toFixed(1)}s`}{!bad && g.speed !== 1 && <i className="cb-speed">×{g.speed}</i>}{!bad && g.b.transition && g.scene.leave && <i className="cb-speed" title="Có chuyển cảnh cuối">↘</i>}</em>
                {!bad && <i className="cb-blk-rz" title={`Kéo để co giãn: dài hơn = chậm hơn, ngắn hơn = nhanh hơn (${SPEED.min}× – ${SPEED.max}×) · bấm đúp: về ×1`}
                  onPointerDown={e => resize(e, g)} onMouseDown={e => e.preventDefault()} onClick={e => e.stopPropagation()}
                  onDoubleClick={e => { e.stopPropagation(); p.onSpeed(g.b.key, 1); }} />}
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
              <div key={a.key} className={'cb-aud' + (a.start + a.dur > total ? ' cut' : '') + (a.key === selAud ? ' sel' : '') + (a.volume === 0 ? ' mute' : '')} style={{ left: pct(a.start), width: pct(a.dur) }}
                onPointerDown={e => dragAudio(e, a)} title={`${a.label} · bắt đầu ${fmt(a.start)} · dài ${fmt(a.dur)} · âm lượng ${Math.round(a.volume * 100)}% · tốc độ ×${a.speed} — kéo để dời, bấm để chỉnh âm lượng / tốc độ`}>
                <span>{a.volume === 0 ? '🔇' : '♪'} {a.label}</span>
                {a.volume !== 1 && <em>{Math.round(a.volume * 100)}%</em>}
                {a.speed !== 1 && <em>×{a.speed}</em>}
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
