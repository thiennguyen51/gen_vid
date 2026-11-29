/* Step 3, Render: the clip in every frame the user picked, side by side (each block already switched to its template
   of that frame: its family's version, else the beat's / group's / kind's), each with its own play / pause — only the playing one sounds; blocks with no template for a frame
   are listed under it. Export: one MP4 per frame, one after another; the first one saves itself, every file also gets a
   download button (a browser blocks a 2nd automatic download made without a click). */
import { useEffect, useRef, useState } from 'react';
import { Fit, useClock } from '../scenes/_kit/stage';
import { posterOf, type Values } from '../scenes/_kit/types';
import { canExportVideo, exportClip, type ClipSegment } from '../lib/exportVideo';
import { saveBlob } from '../lib/screenshots';
import { FRAMES, clipWideValues, type AudioClip, type ClipBlock, type FrameId } from './ClipBuilder';
import { SegStage, playable, useAudioPlayback, useSegments, type Seg } from './clipStage';
import { useSpaceKey } from '../lib/useSpaceKey';
import './flow.css';

type Props = { frames: { frame: FrameId; blocks: ClipBlock[] }[]; edits: Record<string, Values>; shared: Values; audio: AudioClip[]; fileName: string; onBack: () => void };

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

/** one frame: its preview (as exported) + play / pause; reports its segments up for the export */
function FramePlayer({ frame, blocks, edits, shared, audio, live, onLive, onSegs, keys }: {
  frame: FrameId; blocks: ClipBlock[]; edits: Record<string, Values>; shared: Values; audio: AudioClip[];
  /** Space plays / pauses this frame */ keys: boolean;
  live: boolean; onLive: (on: boolean) => void; onSegs: (f: FrameId, segs: Seg[]) => void;
}) {
  const F = FRAMES[frame];
  const wide = clipWideValues(blocks.map(b => ({ sceneId: b.sceneId, inputs: b.auto })), shared);
  const all = useSegments(blocks, edits, wide), segs = playable(all, frame);
  const skipped = all.filter(g => !segs.some(s => s.b.key === g.b.key));
  const total = segs.reduce((s, g) => s + g.dur, 0);
  const { t, setT, playing, setPlaying } = useClock(total || 1, false);
  useEffect(() => onSegs(frame, segs));
  useEffect(() => { if (!live && playing) setPlaying(false); }, [live, playing]);   // another frame started
  useEffect(() => { if (!playing && live) onLive(false); }, [playing]);              // reached the end
  useEffect(() => { if (t > total) setT(total); }, [t, total]);                     // eslint-disable-line react-hooks/exhaustive-deps
  useAudioPlayback(audio, t, playing && live);
  const atRaw = segs.findIndex(g => t < g.start + g.dur), at = atRaw < 0 ? segs.length - 1 : atRaw;
  const still = !playing && t === 0;   // nothing played yet: the first block's poster frame
  const toggle = () => {
    if (playing) { setPlaying(false); onLive(false); return; }
    if (t >= total - 1e-3) setT(0);
    onLive(true); setPlaying(true);
  };
  useSpaceKey(keys && segs.length > 0, toggle);
  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setT(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total);
  };
  /** keyboard seek: ←/→ 1s, Home / End */
  const seekKey = (e: React.KeyboardEvent) => {
    const to = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? t - 1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? t + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? total : null;
    if (to == null) return;
    e.preventDefault(); setT(Math.max(0, Math.min(total, to)));
  };
  return (
    <div className={'rd-cell ' + frame} data-scenes={segs.map(g => g.b.sceneId).join(' ')}>
      <div className="rd-h"><b>{F.label}</b><span>{segs.length} scene · {fmt(total)}</span></div>
      <div className="rd-stage">
        <div className={'cb-fit ' + frame}>
          {segs.length
            ? <Fit w={F.w} h={F.h}>
                {segs.map((g, i) => {
                  const show = i === at;
                  const lt = still && i === 0 ? posterOf(g.scene, g.values) : show ? Math.min(g.natural, (t - g.start) * g.speed) : 0;   // the template's own time
                  return <SegStage key={g.b.key + '|' + g.b.sceneId} scene={g.scene} values={g.values} t={show ? lt : 0} active={show} frame={F} />;
                })}
              </Fit>
            : <div className="cb-empty" style={{ aspectRatio: `${F.w} / ${F.h}` }}>Không có scene nào hợp khung {F.label}</div>}
        </div>
      </div>
      <div className="rd-ctl">
        <button className="play" onClick={toggle} disabled={!segs.length} title="Phát / dừng khung này (phím Space)">
          {playing ? <svg viewBox="0 0 24 24" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
            : <svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg>}
        </button>
        <div className="rd-bar" onPointerDown={seek} onKeyDown={seekKey} title="Bấm để tua" role="slider" tabIndex={0}
          aria-label={`Tua khung ${F.label}`} aria-valuemin={0} aria-valuemax={Math.round(total * 10) / 10} aria-valuenow={Math.round(t * 10) / 10} aria-valuetext={`${fmt(t)} / ${fmt(total)}`}>
          <i style={{ width: `${total ? t / total * 100 : 0}%` }} />
        </div>
        <span className="rd-time">{fmt(t)} / {fmt(total)}</span>
      </div>
      {skipped.length > 0 && <div className="rd-skip">Bỏ ở khung {F.label}: {skipped.map(g => g.b.label || g.scene.title).join(', ')}</div>}
    </div>
  );
}

export function RenderStep({ frames, edits, shared, audio, fileName, onBack }: Props) {
  /** the frame whose preview plays (and sounds) */
  const [live, setLive] = useState<FrameId | null>(null);
  /** the frame Space drives: the last one started, else the first */
  const [keyFrame, setKeyFrame] = useState<FrameId | null>(null);
  const segsOf = useRef(new Map<FrameId, Seg[]>());
  const onSegs = (f: FrameId, segs: Seg[]) => { segsOf.current.set(f, segs); };

  /* ---------- export: one MP4 per frame ---------- */
  const [exporting, setExporting] = useState<{ i: number; p: number } | null>(null), [err, setErr] = useState('');
  /** the MP4s made by the last export (download buttons) */
  const [files, setFiles] = useState<{ frame: FrameId; blob: Blob; name: string }[]>([]);
  const stop = useRef<AbortController | null>(null);
  const n = frames.length, any = frames.some(x => x.blocks.length > 0);
  async function exportAll() {
    if (exporting) return;
    const ctl = new AbortController(); stop.current = ctl;
    setLive(null); setErr(''); setFiles([]); setExporting({ i: 0, p: 0 });
    const done: typeof files = [];
    try {
      if (!frames.some(x => segsOf.current.get(x.frame)?.length)) throw new Error('không có scene nào hợp các khung đã chọn.');
      for (let i = 0; i < n; i++) {
        const { frame } = frames[i], segs = segsOf.current.get(frame) ?? [], F = FRAMES[frame];
        if (!segs.length) continue;   // nothing fits this frame
        setExporting({ i, p: 0 });
        const total = segs.reduce((s, g) => s + g.dur, 0);
        const blob = await exportClip(segs.map((g): ClipSegment => ({ sceneId: g.b.sceneId, inputs: g.inputs, speed: g.speed, transition: !!g.b.transition })), p => setExporting({ i, p }), ctl.signal,
          audio.filter(a => a.start < total).map(a => ({ url: a.url, start: a.start, volume: a.volume, speed: a.speed })), { w: F.w, h: F.h });
        const name = `${fileName || 'clip'}-${frame}.mp4`;
        if (!done.length) saveBlob(blob, name);   // the first: no click needed; the others wait for theirs
        done.push({ frame, blob, name }); setFiles([...done]);
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setErr('Không xuất được video: ' + ((e as Error).message || e));
    } finally { setExporting(null); stop.current = null; }
  }

  // left column (same width as the edit step — nothing jumps): export and its files · centre: every frame playing
  return (
    <>
      <aside className="st-panel st-res rd-side">
        <div className="rd-side-b">
          <button className="lnk dp-back" onClick={onBack} disabled={!!exporting}>← Quay lại chỉnh</button>
          <div>
            <b className="rd-side-t">Xuất video</b>
            <span className="hint">Xem lại {n} khung bên phải — mỗi khung một file MP4.</span>
          </div>
          <ul className="rd-frames">
            {frames.map(x => <li key={x.frame}><b>{FRAMES[x.frame].label}</b><span>{FRAMES[x.frame].w}×{FRAMES[x.frame].h}</span></li>)}
          </ul>
          {exporting && (
            <div className="rd-prog">
              <span className="hint">Khung {exporting.i + 1}/{n} · {Math.round(exporting.p * 100)}%</span>
              <div className="prog"><i style={{ width: `${Math.round(exporting.p * 100)}%` }} /></div>
            </div>
          )}
          {err && <div className="notice">{err}</div>}
          {files.length > 0 && (
            <div className="rd-files">
              <span>{exporting ? 'Đã xuất' : 'Xuất xong'} — tải từng file:</span>
              {files.map((x, i) => (
                <button key={x.frame} className="btn sec sm" onClick={() => saveBlob(x.blob, x.name)} title={x.name}>⬇ {FRAMES[x.frame].label}{i === 0 ? ' (đã tự tải)' : ''}</button>
              ))}
              {n > 1 && <span className="hint">Trình duyệt chỉ tự tải file đầu — bấm nút để tải các file còn lại.</span>}
            </div>
          )}
          {!canExportVideo() && <div className="hint">Trình duyệt này chưa xuất được video (cần WebCodecs) — dùng Chrome hoặc Edge bản mới.</div>}
        </div>
        <div className="dp-foot">
          {exporting
            ? <button className="btn sec" onClick={() => stop.current?.abort()}>Dừng xuất</button>
            : <button className="btn pri" disabled={!canExportVideo() || !n || !any} onClick={exportAll}
                title={canExportVideo() ? 'MP4 H.264 30fps + audio, mỗi khung một file — giữ tab mở' : 'Cần Chrome / Edge (WebCodecs)'}>🎬 Xuất {n} video</button>}
        </div>
      </aside>
      <main className="st-panel st-pv rd">
        <div className="rd-row">
          {frames.map(x => (
            <FramePlayer key={x.frame} frame={x.frame} blocks={x.blocks} edits={edits} shared={shared} audio={audio}
              live={live === x.frame} onLive={on => { if (on) setKeyFrame(x.frame); setLive(l => on ? x.frame : l === x.frame ? null : l); }} onSegs={onSegs}
              keys={!exporting && (keyFrame ?? frames[0]?.frame) === x.frame} />
          ))}
        </div>
      </main>
    </>
  );
}
