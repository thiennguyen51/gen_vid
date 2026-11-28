import { useEffect, useMemo, useState } from 'react';
import { durationOf, type RegisteredScene } from './types';
import { CanvasStage, DomStage, Fit, useClock, useSceneResources, useSceneValues } from './stage';
import { withLeave } from './leave';
import { ConfigPanel } from './ConfigPanel';
import './scenes.css';

type Mode = 'design' | 'render' | 'both';
const MODES: [Mode, string][] = [['design', 'Design'], ['render', 'Render'], ['both', 'Both']];

const fmt = (t: number) => t.toFixed(2).padStart(5, '0') + 's';

export function SceneViewer({ scene }: { scene: RegisteredScene }) {
  const fps = scene.fps ?? 30;
  const [mode, setMode] = useState<Mode>('both');
  const [loop, setLoop] = useState(true);
  const { values, set, reset } = useSceneValues(scene);
  const duration = durationOf(scene, values);
  const { t, setT, playing, setPlaying } = useClock(duration, loop);
  const res = useSceneResources(scene, values);
  const [exit, setExit] = useState(false), shown = useMemo(() => withLeave(values, exit), [values, exit]);   // its exit (leave), off by default
  const hasConfig = !!scene.config && Object.keys(scene.config).length > 0;
  const frame = Math.round(t * fps);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); setPlaying(p => !p); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); setPlaying(false);
        const d = (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1);
        setT((frame + d) / fps);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return (
    <div className="sc-page">
      <div className="sc-head">
        <a className="lnk" href="#/scenes">← Tất cả scene</a>
        <h2>{scene.title} <code>{scene.id}</code></h2>
        {scene.description && <p className="hint">{scene.description}</p>}
        <div className="hint">{scene.width}×{scene.height} · {+duration.toFixed(2)}s · {fps}fps · <code>src/{scene.dir}/{scene.id}/</code></div>
      </div>

      <div className="sc-tools">
        <div className="seg">{MODES.map(([m, l]) => <button key={m} className={m === mode ? 'on' : ''} onClick={() => setMode(m)}>{l}</button>)}</div>
        {scene.leave && <label className="sc-check"><input type="checkbox" checked={exit} onChange={e => setExit(e.target.checked)} /> Chuyển cảnh cuối ({scene.leave === 'text' ? 'chữ rời đi + tối dần' : 'tối dần'})</label>}
      </div>
      {res.error && <div className="notice">{res.error}</div>}

      <div className={hasConfig ? 'sc-body' : ''}>
        {mode === 'both' ? (
          <div className="sc-side">
            <div><div className="sc-lbl">Design · React</div><Fit w={scene.width} h={scene.height}><DomStage scene={scene} t={t} values={shown} /></Fit></div>
            <div><div className="sc-lbl">Render · Canvas</div><Fit w={scene.width} h={scene.height}><CanvasStage scene={scene} t={t} values={shown} images={res.images} videos={res.videos} ready={res.ready} /></Fit></div>
          </div>
        ) : (
          <div className="sc-one">
            <Fit w={scene.width} h={scene.height}>
              {mode === 'design'
                ? <DomStage scene={scene} t={t} values={shown} />
                : <CanvasStage scene={scene} t={t} values={shown} images={res.images} videos={res.videos} ready={res.ready} />}
            </Fit>
          </div>
        )}
        {hasConfig && <ConfigPanel config={scene.config!} values={values} onChange={set} onReset={reset} />}
      </div>

      <div className="bar sc-bar">
        <button className="play" onClick={() => setPlaying(!playing)} title="Phát / dừng (phím cách)">
          <svg viewBox="0 0 24 24" fill="#fff">{playing ? <path d="M6 4.5h4v15H6zM14 4.5h4v15h-4z" /> : <path d="M7 4.5v15l13-7.5z" />}</svg>
        </button>
        <button className="btn sec sm" onClick={() => { setPlaying(false); setT((frame - 1) / fps); }} title="Lùi 1 khung (←)">‹</button>
        <input type="range" min={0} max={duration} step={1 / fps} value={t} onChange={e => { setPlaying(false); setT(+e.target.value); }} />
        <button className="btn sec sm" onClick={() => { setPlaying(false); setT((frame + 1) / fps); }} title="Tới 1 khung (→)">›</button>
        <div className="time">{fmt(t)} · #{frame}</div>
        <label className="sc-loop"><input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} /> Lặp</label>
      </div>
    </div>
  );
}
