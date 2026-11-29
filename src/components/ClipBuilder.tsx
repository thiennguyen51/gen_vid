/* The studio (the whole page): the final clip as blocks of templates the user puts together, plus an audio track.
   Three steps (`step`, owned by App): need — left panel = the need form (`needPanel`), centre = `needPreview` (the preset
   gallery) in place of the preview · edit — left panel = DetailPanel
   (tabs Template / Text / Stock / Music of the selected block, back to the form, on to Render) · render —
   `renderPanel` in place of both (its left panel: export · its centre: every frame), same columns as edit.
   Centre, Preview: the whole clip played block after block (canvas versions, as exported) with the audio ·
   bottom: the timeline —
     video track: blocks side by side, as long as they last (AI tag while what the AI put there is untouched); drag a
                  block to reorder, drop a clip / image asset to add a step block there
     audio track: audio items at their start time; drag to move, drop an audio asset to add one, click → its volume and
     speed in the Music tab
   Values of a block = template defaults < what the page passes (`auto`) < the user's edits < the clip-wide fields
   (`shared` fields: logo, colour set… — one value for every block). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sceneById, scenesOfKind } from '../scenes/_kit/registry';
import { Fit, useClock } from '../scenes/_kit/stage';
import { posterOf, type SceneKind, type Values } from '../scenes/_kit/types';
import { FPS } from '../lib/exportVideo';
import { autoValues, type AiInputs } from './TemplateInputs';
import { SegStage, playable, useAudioPlayback, useSegments, type Seg } from './clipStage';
import { DetailPanel, type DetailTab } from './DetailPanel';
import { useSpaceKey } from '../lib/useSpaceKey';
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
export const TEMPLATE_MIME = 'application/x-momo-template';
/** the frame of the clip: every block's template must have this size (every square template is 1200×1200) */
export const FRAMES = {
  ngang: { w: 1920, h: 1080, label: 'Ngang 16:9' }, vuong: { w: 1200, h: 1200, label: 'Vuông 1:1' }, doc: { w: 1080, h: 1920, label: 'Dọc 9:16' },
} as const;
export type FrameId = keyof typeof FRAMES;
/** the frames in order: the main one (edited in the studio) is the first chosen, Render shows them in this order */
export const FRAME_ORDER: FrameId[] = ['ngang', 'vuong', 'doc'];
/** exactly the frame's size — the only templates LISTED in a frame (Template tab, "+" picker, a new block's default):
    square ones only in Vuông, Ngang / Dọc ones only in theirs */
export const sameSize = (sc: { width: number; height: number } | undefined, f: FrameId) => !!sc && sc.width === FRAMES[f].w && sc.height === FRAMES[f].h;
/** a template that PLAYS in the frame: its size, or square (in Ngang / Dọc: centred, black bars left / right or above /
    below — letterbox) — a square block with no other version there keeps playing and exporting */
export const fitsFrame = (sc: { width: number; height: number } | undefined, f: FrameId) => !!sc && (sameSize(sc, f) || sc.width === sc.height);
/** the first template of a kind for a new block in a frame: the frame's size only, the clip's own before banners */
export const firstFor = <S extends { id: string; width: number; height: number }>(list: S[], f: FrameId) => {
  const ok = list.filter(sc => sameSize(sc, f)), rank = (sc: S) => sc.id.startsWith('banner-') ? 1 : 0;
  return [...ok].sort((a, b) => rank(a) - rank(b))[0]?.id ?? null;
};
const KINDS: [SceneKind, string][] = [['cover', 'Cover · mở đầu'], ['clip', 'Clip · video toàn khung'], ['step', 'Bước'], ['content', 'Nội dung · cảnh riêng'], ['end', 'End · kết']];
const BLOCK_MIME = 'application/x-momo-block';

type Props = {
  blocks: ClipBlock[];
  edits: Record<string, Values>;
  onEdits: (key: string, e: Values) => void;
  /** clip-wide fields the user chose (logo, colour set…) */
  shared: Values;
  onShared: (v: Values) => void;
  /** another template for a block (same section of the Template tab): the block takes its kind too */
  onTemplate: (key: string, sceneId: string) => void;
  /** add a block with this template (cover → first, end → last, step → before a trailing end) */
  onAdd: (kind: SceneKind, sceneId: string, index?: number) => void;
  onRemove: (key: string) => void;
  /** move block `key` to position `index` (index in the list without it) */
  onReorder: (key: string, index: number) => void;
  /** a block stretched / squeezed on the timeline (or set in the Template tab): its animation speed */
  onSpeed: (key: string, speed: number) => void;
  /** the block's exit (templates with `leave`) switched on / off */
  onTransition: (key: string, on: boolean) => void;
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
  /** volume of an audio item, 0…2 (VOLUME) */
  onAudioVolume: (key: string, volume: number) => void;
  /** speed of an audio item, ×0.5…×2 (AUDIO_SPEED), the pitch kept */
  onAudioSpeed: (key: string, speed: number) => void;
  fileName: string;
  /** uploads of the Stock tab (drop zone, splitting, asset list) and the number of assets */
  /** files picked in the Stock tab (screen recordings / screenshots): into the assets, recordings cut first */
  onFiles: (files: File[]) => void;
  assetPanel: ReactNode;
  assetCount: number;
  /** a Library picture double-clicked: a step block with it */
  onLibrary: (url: string, name: string) => void;
  /** the main frame: every edit is made in it */
  frame: FrameId;
  step: 'need' | 'edit' | 'render';
  /** left panel of step need (the need form) · centre of step need (the preset gallery) · centre of step render (every
      frame, export) */
  needPanel: ReactNode;
  needPreview: ReactNode;
  renderPanel: ReactNode;
  /** the guide, rendered once over the page */
  mascot: ReactNode;
  /** detail panel: back to the need form · on to Render */
  onBack: () => void;
  /** the top bar's "Xuất video": on to Render */
  onApply: () => void;
  /** the colour set the AI chose (null: none) */
  aiTheme: string | null;
  /** what the AI put in a block: its template + the inputs it wrote (undefined: not placed by the AI) */
  aiOf: (key: string) => (AiInputs & { sceneId: string }) | undefined;
  /** the block still holds what the AI put there (AI tag on the timeline) */
  isAiBlock: (key: string) => boolean;
  /** the selected block changed (null: none) — the guide follows it */
  onSelect?: (key: string | null) => void;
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

export const SPEED = { min: .5, max: 2 };   // a block plays at ×0.5 (twice as long) … ×2 (half as long)
export const clampSpeed = (s: number) => Math.round(Math.min(SPEED.max, Math.max(SPEED.min, s)) * 100) / 100;

export function ClipBuilder(p: Props) {
  const { blocks, edits, assets, audio } = p;
  const wide = clipWideValues(blocks.map(b => ({ sceneId: b.sceneId, inputs: b.auto })), p.shared);
  const all = useSegments(blocks, edits, wide), F = FRAMES[p.frame];
  /** the blocks that play: templates of the clip's frame (others are shown, flagged, and skipped) */
  const segs = playable(all, p.frame);
  const total = segs.reduce((s, g) => s + g.dur, 0);
  const ofFrame = (k: SceneKind) => scenesOfKind(k).filter(sc => sameSize(sc, p.frame));   // "+" picker: the frame's size only
  const scale = Math.max(total, 1);                 // seconds across the track width
  const { t, setT, playing, setPlaying } = useClock(total || 1, false);
  const [sel, setSel] = useState<string | null>(null), [selAud, setSelAud] = useState<string | null>(null);   // a block · an audio item
  const [tab, setTab] = useState<DetailTab>('template');
  const cur = all.find(g => g.b.key === sel) ?? null;
  const curSeg = cur ? segs.find(g => g.b.key === cur.b.key) ?? null : null;
  const atRaw = segs.findIndex(g => t < g.start + g.dur), at = atRaw < 0 ? segs.length - 1 : atRaw;
  const still = !playing && t === 0 && !!curSeg;   // nothing played yet: show the selected block's poster frame
  useAudioPlayback(audio, t, playing);
  const togglePlay = () => { if (!playing && t >= total - 1e-3) setT(0); setPlaying(!playing); };
  useSpaceKey(p.step === 'edit' && segs.length > 0, togglePlay);
  /** inputs of a block changed: its clip-wide fields go to the whole clip, the rest stays on the block */
  const setInputs = (b: ClipBlock, e: Values) => {
    const cfg = sceneById(b.sceneId)?.config ?? {}, base = autoValues(b.sceneId, b.auto), own: Values = {}, next = { ...p.shared };
    for (const [k, v] of Object.entries(e)) if (!cfg[k]?.shared) own[k] = v;
    for (const [k, f] of Object.entries(cfg)) if (f.shared) next[k] = e[k] ?? base[k];
    p.onEdits(b.key, own); p.onShared(next);
  };

  // the clip got shorter (block removed, other frame) → playhead back inside it
  useEffect(() => { if (t > total) setT(total); }, [t, total]);   // eslint-disable-line react-hooks/exhaustive-deps
  // the selected block is gone → select the first one
  useEffect(() => { if (sel && !all.some(g => g.b.key === sel)) setSel(null); }, [sel, all]);
  useEffect(() => { if (selAud && !audio.some(a => a.key === selAud)) setSelAud(null); }, [selAud, audio]);
  useEffect(() => { p.onSelect?.(sel); }, [sel]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Render has its own players: this one stops
  useEffect(() => { if (p.step === 'render') setPlaying(false); }, [p.step]);   // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- timeline: scrubbing ---------- */
  const track = useRef<HTMLDivElement>(null);
  const timeAt = (clientX: number) => { const r = track.current!.getBoundingClientRect(); return Math.max(0, (clientX - r.left) / r.width) * scale; };
  const scrub = (e: React.PointerEvent) => {
    setPlaying(false); setT(timeAt(e.clientX));
    const move = (ev: PointerEvent) => setT(timeAt(ev.clientX)), up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  };
  /** select a block and show its poster frame (the start of a block is often its entrance — an empty card) */
  /** the selected scene's template was swapped: show its poster frame (the playhead may be in another scene) */
  const swapped = useRef<{ key: string; id: string } | null>(null);
  useEffect(() => {
    const prev = swapped.current, g = curSeg;
    swapped.current = g ? { key: g.b.key, id: g.b.sceneId } : null;
    if (g && prev && prev.key === g.b.key && prev.id !== g.b.sceneId) { setPlaying(false); setT(g.start + Math.min(g.dur - 1 / FPS, posterOf(g.scene, g.values) / g.speed)); }
  }, [curSeg?.b.key, curSeg?.b.sceneId]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (g: Seg) => { if (sel === g.b.key) { setSel(null); return; } setSel(g.b.key); setPlaying(false); setT(g.start + Math.min(g.dur - 1 / FPS, posterOf(g.scene, g.values) / g.speed)); };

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
      if (!moved) { setSelAud(k => k === a.key ? null : a.key); setTab('music'); }   // a click: select it (its volume / speed in the Music tab)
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
  const tick = scale > 90 ? 15 : scale > 40 ? 10 : 5;
  const ticks = Array.from({ length: Math.floor(scale / tick) + 1 }, (_, i) => i * tick);
  const pct = (s: number) => `${(s / scale) * 100}%`;
  const assetLabel = (id?: string | null) => assets.find(a => a.id === id)?.label ?? '';


  const theme = wide.theme ?? '';

  // step class: the timeline is read-only outside "edit" (need: nothing to edit it with · render: previews only)
  return (
    <div className={'studio ' + p.step}>
      {/* top bar: brand */}
      <header className="st-bar">
        <img src="/logo.png" alt="" />
        <h1>MoMo Studio<span>Dựng clip siêu nhanh</span></h1>
        <a className="st-lic" href="/THIRD_PARTY_NOTICES.txt" target="_blank" rel="noreferrer" title="Thư viện mã nguồn mở dùng trong app và giấy phép của chúng">Giấy phép</a>
        {/* edit → Render (every chosen frame side by side, export) */}
        {p.step === 'edit' && <button className="btn pri sm st-export" disabled={!segs.length} onClick={p.onApply}
          title="Xem lại các khung đã chọn rồi xuất MP4">🎬 Xuất video</button>}
      </header>

      {/* left: the need form · the detail panel · Render: its own left panel (export) + centre (every frame) */}
      {p.step === 'render' ? p.renderPanel : (
        <aside className="st-panel st-res">
          <div key={p.step} className={'st-slide' + (p.step === 'edit' ? ' to-edit' : ' to-need')}>
            {p.step === 'need' ? p.needPanel : (
              <DetailPanel frame={p.frame} cur={cur} edits={edits} wide={wide} setInputs={setInputs}
                onTemplate={p.onTemplate} onAdd={p.onAdd} onRemove={p.onRemove} onDeselect={() => setSel(null)}
                onSpeed={p.onSpeed} onTransition={p.onTransition}
                assets={assets} onAsset={p.onAsset} assetPanel={p.assetPanel} onFiles={p.onFiles} onLibrary={p.onLibrary}
                audio={audio} audioAssets={p.audioAssets} curAud={curAud} selectAudio={setSelAud}
                onAudioAdd={p.onAudioAdd} onAudioFiles={p.onAudioFiles} onAudioRemove={p.onAudioRemove}
                onAudioVolume={p.onAudioVolume} onAudioSpeed={p.onAudioSpeed} total={total}
                aiOf={p.aiOf} aiTheme={p.aiTheme} theme={theme} onTheme={id => p.onShared({ ...p.shared, theme: id })}
                tab={tab} onTab={setTab} onBack={p.onBack} />
            )}
          </div>
        </aside>
      )}

      {/* centre: the whole clip, as exported · Render: every frame */}
      {p.step === 'render' ? null : p.step === 'need' ? <main className="st-panel st-pv pg-host">{p.needPreview}</main> : (
      <main className="st-panel st-pv">
        <div className="st-pv-stage">
          {!segs.length && <div className={'cb-fit ' + p.frame}><div className="cb-empty" style={{ aspectRatio: `${F.w} / ${F.h}` }}>Clip trống · {F.label}<br /><span className="hint">Kéo template (tab Template) hoặc hình / clip (tab Stock) vào timeline</span></div></div>}
          {segs.length > 0 && (
            <div className={'cb-fit ' + p.frame}>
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
        {cur && !curSeg && <div className="notice">Template của scene này là khung {cur.scene.width}×{cur.scene.height}, không hợp khung {F.label} — scene bị bỏ qua khi phát và xuất. Đổi template ở tab Template.</div>}
        <div className="cb-ctl">
          <button className="play" onClick={togglePlay} title="Phát / dừng cả clip (phím Space)">
            {playing ? <svg viewBox="0 0 24 24" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
              : <svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg>}
          </button>
          <div className="cb-now">
            <b>{(still ? curSeg?.b.label : segs[at]?.b.label) ?? '—'}</b>
            <span>{fmt(t)} / {fmt(total)}</span>
          </div>
        </div>
      </main>
      )}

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
          <div className="cb-blocks" ref={blocksEl} onDragOver={onTrackOver} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropAt(null); }} onDrop={onTrackDrop}
            style={{ width: segs.length ? pct(total) : "100%" }}>
            {!all.length && <div className="cb-slot">{p.step === 'need' ? 'Điền nhu cầu bên trái để AI dựng timeline' : 'Timeline trống — AI sẽ dựng ở đây, hoặc kéo template / hình từ tab Template / Stock vào'}</div>}
            {all.map(g0 => { const i = segs.findIndex(x => x.b.key === g0.b.key), g = i < 0 ? g0 : segs[i], bad = i < 0; return (
              <button key={g.b.key} draggable
                className={`cb-blk k-${g.b.kind}` + (g.b.key === sel ? ' sel' : '') + (playing && i === at ? ' now' : '') + (dragging === g.b.key ? ' drag' : '') + (bad ? ' bad' : '')}
                style={bad ? { flex: '0 0 96px' } : { flexGrow: g.dur }} onClick={() => bad ? setSel(g.b.key) : pick(g)}
                title={bad ? `${g.b.label} · ${g.scene.title}: không hợp khung ${F.label} — bỏ qua` : `${g.b.label} · ${g.scene.title} · ${g.dur.toFixed(1)}s${g.speed !== 1 ? ` (×${g.speed})` : ''} — kéo để đổi thứ tự, kéo mép phải để co giãn`}
                onDragStart={e => { e.dataTransfer.setData(BLOCK_MIME, g.b.key); e.dataTransfer.effectAllowed = 'move'; setDragging(g.b.key); }}
                onDragEnd={() => { setDragging(null); setDropAt(null); }}>
                <b>{g.b.label}</b>
                <span>{g.b.asset ? assetLabel(g.b.asset) : g.scene.title}</span>
                <em>{bad ? 'không hợp khung' : `${g.dur.toFixed(1)}s`}{!bad && g.speed !== 1 && <i className="cb-speed">×{g.speed}</i>}{!bad && g.b.transition && g.scene.leave && <i className="cb-speed" title="Có chuyển cảnh cuối">↘</i>}</em>
                {p.isAiBlock(g.b.key) && <i className="cb-ai cb-blk-ai" title="AI đặt scene này — chưa sửa">AI</i>}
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
            {!audio.length && <span className="cb-audio-hint">Kéo nhạc từ tab Music vào đây</span>}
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
                  <div className="cb-pick-h">Nhạc đã tải</div>
                  {!p.audioAssets.length && <div className="cb-pick-empty">Chưa có nhạc — tải file bên dưới hoặc ở tab Music.</div>}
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
                    <span>.mp3 .m4a .wav — thêm vào tab Music và đặt lên track</span>
                  </button>
                </div>
                <input ref={audioFile} type="file" accept="audio/*" multiple hidden
                  onChange={e => { if (e.target.files?.length) p.onAudioFiles(e.target.files); e.target.value = ''; setPicking(null); }} />
              </div>
            )}
          </div>
        </div>
      </div>
      {p.mascot}
    </div>
  );
}
