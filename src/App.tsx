import { useMemo, useRef, useState } from 'react';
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
import { ASSET_MIME, ClipBuilder, fitsFrame, type AssetRef, type AudioClip, type ClipBlock, type FrameId } from './components/ClipBuilder';
import { COVER_INPUTS, NO_INPUTS, TEMP_TITLE, stepInputs } from './components/TemplatePreview';
import { sceneById, scenesOfKind } from './scenes/_kit/registry';

const fmtT = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const slug = (s: string) => s.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'clip';
const shotName = (base: string, i: number, j: number) => `${base}_doan-${String(i + 1).padStart(2, '0')}_man-${j + 1}.png`;
const isImage = (f: File) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif)$/i.test(f.name);
const isAudio = (f: File) => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name);
const clipSpan = (u: Unit[]) => ({ a: u[0].a, b: u[u.length - 1].end });
/** asset list → timeline (ClipBuilder reads it on drop) */
const dragAsset = (kind: Asset['kind'], id: string) => ({
  draggable: true,
  onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData(ASSET_MIME, `${kind}|${id}`); e.dataTransfer.effectAllowed = 'copy'; },
});

/** a block of the clip as the user set it: template + (step) the clip / image asset it takes */
type BlockSpec = { key: string; kind: SceneKind; sceneId: string; asset: string | null };
type AudioSpec = { key: string; asset: string; start: number };
let seq = 0;
/** the first template of a kind in a frame */
const tplFor = (kind: SceneKind, f: FrameId) => {
  const list = scenesOfKind(kind).filter(sc => fitsFrame(sc, f));
  return (list.find(sc => !sc.id.startsWith('banner-')) ?? list[0])?.id ?? null;   // the clip's own templates before banners
};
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
  const queue = useRef<File[]>([]), busy = useRef(false);
  const [queued, setQueued] = useState(0);
  const [editing, setEditing] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // the clip: blocks the user puts together (a step block may take one clip / image asset) + the audio track
  const [specs, setSpecs] = useState<BlockSpec[]>([]);     // starts empty: cover / end / steps are all optional
  const [track, setTrack] = useState<AudioSpec[]>([]);
  const [frame, setFrame] = useState<FrameId>('ngang');
  /** another frame: each block takes the first template of its kind there (none → kept, flagged and skipped) */
  function changeFrame(f: FrameId) {
    setFrame(f);
    setSpecs(list => list.map(b => fitsFrame(sceneById(b.sceneId), f) ? b : { ...b, sceneId: tplFor(b.kind, f) ?? b.sceneId }));
  }
  // template inputs changed by the user, per block key, over the automatic ones
  const [edits, setEdits] = useState<Record<string, Values>>({});

  const groups = useMemo(() => split ? groupUnits(split.units, split.level).map(dropLeadingAuto) : [], [split?.units, split?.level]);
  const counts = useMemo(() => split ? (Object.keys(SPLIT_LEVELS) as SplitLevel[]).map(k => [k, groupUnits(split.units, k).length] as const) : [], [split?.units]);

  /* ---------- adding files ---------- */
  async function handleFiles(list: FileList | null) {
    if (!list) return;
    const skipped: string[] = [];
    for (const f of [...list]) {
      if (isVideoFile(f)) queue.current.push(f);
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
    const f = queue.current.shift(); setQueued(queue.current.length);
    if (!f) { busy.current = false; return; }
    busy.current = true;
    const url = URL.createObjectURL(f);
    let info: VideoInfo;
    try { info = await probeVideo(url, f.name); }
    catch {
      URL.revokeObjectURL(url);
      setNotice(`Chưa đọc được video "${f.name}". Video quay màn hình iPhone thường ở định dạng HEVC: mở tool bằng Safari hoặc Chrome trên máy Mac, hoặc trên iPhone chọn Cài đặt → Camera → Định dạng → Tương thích nhất rồi quay lại.`);
      return nextVideo();
    }
    const source = `v${++seq}`;
    setSplit({ source, video: info, units: [], level: 'mid', phase: 'reading', progress: 0, again: false });
    try {
      const us = await detectScenes(info.url, info.dur, p => setSplit(s => s && { ...s, progress: clamp(p / 2) }));
      if (us.length < 2) { setNotice(`"${f.name}": không thấy chỗ chuyển màn hình nào — giữ cả video thành 1 đoạn.`); return keepWhole(source, info, us); }
      try { await refineTaps(info, us); } catch { /* keep the coarse boxes */ }
      await snapThumbs(info, us);
      setSplit(s => s && { ...s, units: us, phase: 'review' });
    } catch {
      setNotice(`"${f.name}": không đọc được video — giữ cả video thành 1 đoạn.`);
      return keepWhole(source, info, []);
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
    commit(split.source, split.video, split.units, groups.map(g => clipStep(g).map(u => ({ ...u, hlAuto: !!u.hl && !u.hlUser }))));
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
    if (a.kind !== 'clip') URL.revokeObjectURL(a.url);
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
    let n = 0, m = 0;
    return specs.map(b => {
      if (b.kind === 'clip') {   // the cut clip, full frame: the file + its start / end in it
        const a = assets.find(x => x.id === b.asset), src = a?.kind === 'clip' ? srcOf(a.source) : undefined;
        const auto: Values = a?.kind === 'clip' && src ? { video: src.video.url, start: clipSpan(a.units).a.toFixed(3), end: clipSpan(a.units).b.toFixed(3) } : {};
        return { key: b.key, kind: b.kind, label: `Clip ${++m}`, sceneId: b.sceneId, asset: a?.kind === 'clip' ? a.id : null, auto };
      }
      // cover: the temporary title for the clip's own covers (title / chip / sub); a banner keeps its own sample text
      if (b.kind !== 'step') return { key: b.key, kind: b.kind, label: b.kind === 'cover' ? 'Cover' : 'End', sceneId: b.sceneId,
        auto: b.kind === 'cover' && sceneById(b.sceneId)?.config?.title ? COVER_INPUTS : NO_INPUTS };
      const a = assets.find(x => x.id === b.asset), label = `Bước ${++n}`, src = a?.kind === 'clip' ? srcOf(a.source) : undefined;
      const auto = a?.kind === 'clip' && src ? stepInputs(a.units, n, src.video.url)
        : a?.kind === 'image' ? { ...NO_ASSET, label, screens: JSON.stringify([{ src: a.url, hl: '', pop: '' }]) }
        : { ...NO_ASSET, label };
      return { key: b.key, kind: b.kind, label, sceneId: b.sceneId, asset: a && a.kind !== 'audio' ? a.id : null, auto };
    });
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
  const addAudio = (asset: string, start?: number) => setTrack(tr => {
    // default: after the last item on the track
    const s = start ?? tr.reduce((m, x) => Math.max(m, x.start + (audios.find(a => a.id === x.asset)?.dur ?? 0)), 0);
    return [...tr, { key: `a${++seq}`, asset, start: s }];
  });

  const assetRefs: AssetRef[] = [
    ...clips.map(c => ({ id: c.id, label: clipLabel(c), kind: 'clip' as const })),
    ...images.map(i => ({ id: i.id, label: i.name, kind: 'image' as const })),
  ];
  const audioClips: AudioClip[] = track.flatMap(x => {
    const a = audios.find(y => y.id === x.asset);
    return a ? [{ key: x.key, asset: a.id, label: a.name, url: a.url, dur: a.dur, start: x.start }] : [];
  });
  const used = new Set<string | null>([...specs.map(b => b.asset), ...track.map(x => x.asset)]);
  const editU = split && editing != null ? split.units[editing] : null;

  return (
    <div className="page">
      <header className="brand">
        <img src="/logo.png" alt="" />
        <h1>MoMo Studio<span>Tạo Clip Hướng dẫn</span></h1>
      </header>
      <p className="sub">Thả video quay màn hình app MoMo (tách thành các đoạn clip theo từng lần bấm + ảnh màn hình), hình ảnh và audio vào Asset, rồi dựng clip từ các block template và track audio.</p>

      <section className="sec">
        <h2><span className="num">1</span>Asset</h2>
        <div
          className={'drop' + (over ? ' over' : '')}
          onClick={() => fileRef.current?.click()}
          onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
          onDragLeave={() => setOver(false)}
          onDrop={e => { e.preventDefault(); setOver(false); handleFiles(e.dataTransfer.files); }}
        >
          <b>Kéo thả</b> video quay màn hình, hình ảnh, audio<br />
          <span className="hint">hoặc bấm để chọn (nhiều file) · video .mp4 .mov .webm → tách đoạn clip + ảnh màn hình · hình .png .jpg .webp · audio .mp3 .m4a .wav</span>
        </div>
        <input ref={fileRef} type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />
        {notice && <div className="notice">{notice}</div>}

        {split?.phase === 'reading' && (
          <div className="asset-box">
            <b>Đang đọc {split.video.name}…</b>{queued > 0 && <span className="hint"> · còn {queued} video chờ</span>}
            <div className="hint">Tìm các lần chuyển màn hình và nút đã bấm. Video dài bao nhiêu thì đọc khoảng bấy nhiêu giây — giữ tab này mở.</div>
            <div className="prog"><i style={{ width: (split.progress * 100).toFixed(0) + '%' }} /></div>
          </div>
        )}

        {split?.phase === 'review' && (
          <div className="asset-box">
            <b>{split.video.name}: tách thành {groups.length} đoạn?</b>{queued > 0 && <span className="hint"> · còn {queued} video chờ</span>}
            <div className="hint"><b>Chi tiết</b>: mỗi lần bấm là 1 đoạn. <b>Gọn</b>: 2 lần bấm trên cùng một màn hình (kể cả popup) gộp thành 1 đoạn. Màn hình tự chuyển (loading, thông báo) không thành đoạn riêng. Khung nét đứt là nút tool dò được — bấm "✎ Chỉnh" để sửa, ✕ để bỏ màn hình đó.</div>
            <div className="seg" style={{ marginTop: 10 }}>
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
        )}

        {!assets.length && !split && <div className="hint">Chưa có asset nào.</div>}
        {assets.length > 0 && <div className="hint">Kéo đoạn clip / hình vào track Video, audio vào track Audio của timeline bên dưới — hoặc dùng các nút "+ Thêm".</div>}

        {/* clips, per recording */}
        {sources.map(src => {
          const cs = clips.filter(c => c.source === src.id), base = slug(src.video.name);
          if (!cs.length) return null;
          return (
            <div className="asset-box" key={src.id}>
              <div className="asset-h">
                <b>🎞 {src.video.name}</b>
                <span className="hint">{src.video.vw}×{src.video.vh} · {fmtT(src.video.dur)} · {cs.length} đoạn</span>
                <span className="asset-acts">
                  <button className="lnk" onClick={() => cs.forEach(c => addBlock(clipKind, c.id))}>+ Thêm tất cả vào clip</button>
                  {src.units.length > 1 && <button className="lnk" onClick={() => reSplit(src)}>Chọn lại cách tách</button>}
                  <button className="lnk" disabled={saving} onClick={() => saveShots(src.video, cs.flatMap((c, i) => c.units.map((u, j) => ({ u, name: shotName(base, i, j) }))))}>{saving ? 'Đang chụp…' : '⬇ Tải tất cả ảnh'}</button>
                  <button className="lnk" onClick={() => saveJSON(src, cs)}>⬇ JSON</button>
                  <button className="lnk" onClick={() => dropSource(src.id)}>Bỏ video</button>
                </span>
              </div>
              <div className="steps">
                {cs.map((c, i) => { const span = clipSpan(c.units); return (
                  <div className="grp asset-drag" key={c.id} {...dragAsset('clip', c.id)} title="Kéo vào track Video của timeline">
                    <div className="grp-h">
                      <b>⠿ Đoạn {c.n}</b><span className="hint" style={{ margin: 0 }}>{c.units.length} màn hình · {fmtT(span.a)} – {fmtT(span.b)}</span>
                      <button className="lnk" onClick={() => addBlock(clipKind, c.id)}>+ Thêm vào clip</button>
                      {used.has(c.id) && <span className="sc-tag ok">đang dùng</span>}
                      <button className="lnk asset-x" onClick={() => removeAsset(c.id)} title="Bỏ đoạn này khỏi asset">✕</button>
                    </div>
                    <div className="shotrow">
                      <div className="shots">
                        {c.units.map((u, j) => (
                          <div className="shot" key={j}>
                            <ScreenFigure unit={u} caption={`${u.hl ? 'bấm' : 'kết quả'} · ${fmtT(freezeTime(u))}`} />
                            <button className="lnk" disabled={saving} onClick={() => saveShots(src.video, [{ u, name: shotName(base, i, j) }])}>Tải ảnh</button>
                          </div>
                        ))}
                      </div>
                      <StepClip src={src.video.url} a={span.a} b={span.b} aspect={src.video.vw / src.video.vh} />
                    </div>
                  </div>
                ); })}
              </div>
            </div>
          );
        })}

        {images.length > 0 && (
          <div className="asset-box">
            <div className="asset-h"><b>🖼 Hình ảnh</b><span className="hint">{images.length} hình · làm màn hình cho block bước</span></div>
            <div className="asset-imgs">
              {images.map(im => (
                <div className="asset-img asset-drag" key={im.id} {...dragAsset('image', im.id)} title="Kéo vào track Video của timeline">
                  <img src={im.url} alt="" />
                  <div className="asset-img-b">
                    <span title={im.name}>{im.name}</span>
                    <button className="lnk asset-x" onClick={() => removeAsset(im.id)} title="Bỏ hình">✕</button>
                  </div>
                  <div className="asset-img-b">
                    <span className="hint" style={{ margin: 0 }}>{im.w}×{im.h}</span>
                    {used.has(im.id) ? <span className="sc-tag ok">đang dùng</span> : <button className="lnk" onClick={() => addBlock('step', im.id)}>+ Thêm vào clip</button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {audios.length > 0 && (
          <div className="asset-box">
            <div className="asset-h"><b>♪ Audio</b><span className="hint">{audios.length} file · đặt lên track Audio của timeline</span></div>
            {audios.map(au => (
              <div className="asset-aud asset-drag" key={au.id} {...dragAsset('audio', au.id)} title="Kéo vào track Audio của timeline">
                <b title={au.name}>⠿ {au.name}</b>
                <span className="hint" style={{ margin: 0 }}>{fmtT(au.dur)}</span>
                <audio src={au.url} controls preload="metadata" />
                <button className="lnk" onClick={() => addAudio(au.id)}>+ Thêm vào track audio</button>
                {used.has(au.id) && <span className="sc-tag ok">đang dùng</span>}
                <button className="lnk asset-x" onClick={() => removeAsset(au.id)} title="Bỏ audio">✕</button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="sec">
        <h2><span className="num">2</span>Dựng clip</h2>
        <div className="hint">Clip cuối = các block template nối tiếp nhau trên track Video + các audio trên track Audio. Kéo block để đổi thứ tự, kéo audio để dời; bấm một block để đổi template, chọn asset và sửa input (bên trái); bên phải phát cả clip (kèm audio) như khi xuất. Chữ chưa sửa là "Tiêu đề tạm".</div>
        <ClipBuilder
          blocks={blocks} edits={edits} fileName={sources[0] ? slug(sources[0].video.name) : 'clip'}
          frame={frame} onFrame={changeFrame}
          onEdits={(key, e) => setEdits(m => ({ ...m, [key]: e }))}
          onTemplate={(key, id) => patch(key, { sceneId: id })}
          onAdd={(kind, id, index) => addBlock(kind, null, index, id)}
          onRemove={key => { setSpecs(list => list.filter(b => b.key !== key)); setEdits(m => { const { [key]: _, ...rest } = m; return rest; }); }}
          onReorder={reorder}
          assets={assetRefs}
          onAsset={(key, asset) => patch(key, { asset })}
          onDropAsset={(asset, index) => addBlock(assets.find(a => a.id === asset)?.kind === 'clip' ? clipKind : 'step', asset, index)}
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
          onAudioRemove={key => setTrack(tr => tr.filter(x => x.key !== key))}
        />
      </section>

      {editU && editU.thumbURL && split && (
        <HighlightEditor
          src={editU.thumbURL} aspect={split.video.vw / split.video.vh} initial={editU.hl}
          onCancel={() => setEditing(null)}
          onDone={hl => { updateUnit(editing!, hl); setEditing(null); }}
        />
      )}
    </div>
  );
}
