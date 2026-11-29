/* "▶ Preview mẫu" of a preset card: its chain playing as a real clip — no AI. Each beat is its first template of the
   primary frame with the template's own sample inputs (+ the clip-wide defaults: colour set, logo), optional beats
   included, a repeated beat twice (Bước 1, Bước 2) so the rhythm shows, the End logo added unless the scenario has none;
   every block at its natural length. Played like the studio preview (clipStage: one canvas per block, the one under the
   playhead shown), in a loop. A modal: Esc / ✕ / backdrop close it (and unmount the player); "Dùng preset này" picks it. */
import { useEffect, useMemo, useRef } from 'react';
import { sceneById, scenesOfKind } from '../scenes/_kit/registry';
import { Fit, useClock } from '../scenes/_kit/stage';
import type { Values } from '../scenes/_kit/types';
import { beatTemplates, PLACEHOLDER_SCREEN } from '../lib/aiPlan';
import type { Scenario } from '../lib/scenarios';
import { clipWideValues, firstFor, FRAMES, type ClipBlock, type FrameId } from './ClipBuilder';
import { playable, SegStage, useSegments } from './clipStage';
import { useSpaceKey } from '../lib/useSpaceKey';
import './flow.css';

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const NO_EDITS: Record<string, Values> = {};

/** the sample blocks of a scenario in a frame (beats with no template there are left out) */
export function sampleBlocks(sc: Scenario, frame: FrameId): ClipBlock[] {
  const out: ClipBlock[] = [];
  let step = 0;
  for (const b of sc.beats) {
    const id = beatTemplates(b.templates, frame)[0], s = id ? sceneById(id) : undefined;
    if (!s?.kind) continue;
    const n = b.repeat ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const auto: Values = s.kind === 'step' ? { label: `Bước ${++step}`, screens: PLACEHOLDER_SCREEN } : {};
      out.push({ key: `${b.id}:${i}`, kind: s.kind, sceneId: s.id, label: b.name + (n > 1 ? ` ${i + 1}` : ''), auto });
    }
  }
  const end = firstFor(scenesOfKind('end').filter(s => !!s.draw), frame);
  if (!sc.noEnd && !out.some(b => b.kind === 'end') && end) out.push({ key: 'end', kind: 'end', sceneId: end, label: 'Kết', auto: {} });
  return out;
}

function Player({ sc, frame }: { sc: Scenario; frame: FrameId }) {
  const F = FRAMES[frame];
  const blocks = useMemo(() => sampleBlocks(sc, frame), [sc, frame]);
  const wide = useMemo(() => clipWideValues(blocks.map(b => ({ sceneId: b.sceneId, inputs: b.auto }))), [blocks]);
  const segs = playable(useSegments(blocks, NO_EDITS, wide), frame);
  const total = segs.reduce((s, g) => s + g.dur, 0);
  const { t, setT, playing, setPlaying } = useClock(total || 1, true);
  useEffect(() => { setPlaying(true); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const atRaw = segs.findIndex(g => t < g.start + g.dur), at = atRaw < 0 ? segs.length - 1 : atRaw;
  const bar = useRef<HTMLDivElement>(null);
  useSpaceKey(true, () => { if (!playing && t >= total - 1e-3) setT(0); setPlaying(!playing); });
  /** jump to `to` and keep playing (the clock restarts from there: while it runs, it overwrites t) */
  const jump = (to: number) => {
    setT(to);
    if (playing) { setPlaying(false); requestAnimationFrame(() => setPlaying(true)); }
  };
  const seek = (clientX: number) => { const r = bar.current!.getBoundingClientRect(); jump(Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * total); };
  return (
    <>
      <div className={'pp-stage ' + frame}>
        <div className={'cb-fit' + (frame === 'doc' ? ' doc' : '')}>
          <Fit w={F.w} h={F.h}>
            {segs.map((g, i) => (
              <SegStage key={g.b.key} scene={g.scene} values={g.values} t={i === at ? Math.min(g.natural, (t - g.start) * g.speed) : 0} active={i === at} frame={F} />
            ))}
          </Fit>
        </div>
      </div>
      <div className="pp-ctl">
        <button className="play" onClick={() => setPlaying(!playing)} title={(playing ? 'Dừng' : 'Phát') + ' (phím Space)'} aria-label={playing ? 'Dừng' : 'Phát'}>
          {playing ? <svg viewBox="0 0 24 24" fill="#fff"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
            : <svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg>}
        </button>
        <div className="pp-bar-w">
          <div ref={bar} className="pp-bar" role="slider" aria-label="Vị trí" aria-valuemin={0} aria-valuemax={+total.toFixed(1)} aria-valuenow={+t.toFixed(1)} tabIndex={0}
            onPointerDown={e => seek(e.clientX)}
            onKeyDown={e => { if (e.key === 'ArrowRight') jump(Math.min(total, t + 1)); else if (e.key === 'ArrowLeft') jump(Math.max(0, t - 1)); }}>
            {segs.slice(1).map(g => <i key={g.b.key} className="pp-cut" style={{ left: `${(g.start / total) * 100}%` }} />)}
            <i className="pp-fill" style={{ width: `${(t / (total || 1)) * 100}%` }} />
          </div>
          <span className="pp-now"><b>{segs[at]?.b.label ?? '—'}</b> · {fmt(t)} / {fmt(total)}</span>
        </div>
      </div>
      <div className="pp-chips" role="group" aria-label="Các cảnh">
        {segs.map((g, i) => (
          <button key={g.b.key} className={'pp-chip' + (i === at ? ' on' : '')} aria-current={i === at}
            onClick={() => jump(g.start + 1e-3)} title={`${g.scene.title} · ${g.dur.toFixed(1)}s`}>
            {g.b.label}<em>{g.dur.toFixed(1)}s</em>
          </button>
        ))}
      </div>
    </>
  );
}

type Props = { sc: Scenario; frame: FrameId; /** why it cannot be picked ('' = it can) */ issue: string; onUse: () => void; onClose: () => void };

export function PresetPreview({ sc, frame, issue, onUse, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    box.current?.focus();
    return () => removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="pp" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={'pp-box ' + frame} role="dialog" aria-modal="true" aria-label={`Preview mẫu: ${sc.name}`} tabIndex={-1}>
        <div className="pp-head">
          <div><b>{sc.name}</b><span>Preview mẫu · chữ, hình mẫu của template — khi dựng, AI viết theo mô tả của bạn</span></div>
          <button className="pp-x" onClick={onClose} title="Đóng (Esc)" aria-label="Đóng">✕</button>
        </div>
        <Player sc={sc} frame={frame} />
        <div className="pp-foot">
          {issue && <span className="pp-why">Chưa dùng được: {issue}</span>}
          <button className="btn sec" onClick={onClose}>Đóng</button>
          <button className="btn pri" disabled={!!issue} onClick={() => { onUse(); onClose(); }}>Dùng preset này</button>
        </div>
      </div>
    </div>
  );
}
