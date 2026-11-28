/* Design version: footage A + popping notification, footage B + typed receipt card (motion: shared.ts; fixed
   styling: scene.module.css). Inline: what changes per frame (pop, burst, typed glyphs) and the text-fitted notif box. */
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../_kit/types';
import { useFontsVersion } from '../_momo/Cover';
import { RC, blobsD, burstFrame, clipTime, lineBox, notifBox, notifFrame, receiptFrame, zoomB, type Fam, type Placed, type Zoom } from './shared';
import type { Values } from './config';
import s from './scene.module.css';

/* Background footage: a still (image field) or, when set, a clip (video field) seeked to the scene time — object-fit:
   cover in the frame, scaled about (cx, cy). The canvas twin is drawFootage (canvas.ts). Fixed styling: .footage / .media
   in scene.module.css. */
function Footage({ url, video, t, t0 = 0, W, H, z, style }: { url: string; video: string; t: number; t0?: number; W: number; H: number; z: Zoom; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {   // the video shows the frame at its time (seek, no playback)
    const v = ref.current;
    if (!v || v.readyState < 1) return;
    const vt = clipTime(v, t, t0);
    if (Math.abs(v.currentTime - vt) > 1e-3) v.currentTime = vt;
  });
  const zoom: CSSProperties = { transformOrigin: `${z.cx}px ${z.cy}px`, transform: `scale(${z.s})` };
  return (
    <div className={s.footage} style={{ '--w': `${W}px`, '--h': `${H}px`, ...style } as CSSProperties}>
      {video
        ? <video ref={ref} className={s.media} src={video} muted playsInline preload="auto" style={zoom}
            onLoadedMetadata={e => { e.currentTarget.currentTime = clipTime(e.currentTarget, t, t0); }} />
        : url && <img className={s.media} src={url} alt="" style={zoom} />}
    </div>
  );
}

/* A line of placed runs: one absolutely placed span per run, baseline at `base`. The canvas draws the same runs with
   fillText at (x, base) — see drawRuns in canvas.ts. Fixed styling: .run in scene.module.css; `ink` / `accent` may be
   CSS colours or var(--…) set by the scene's CSS. */
function RunsView({ runs, base, dx = 0, dy = 0, fam, ink, accent, opacity }: {
  runs: Placed[]; base: number; dx?: number; dy?: number; fam: Fam; ink: string; accent?: (mark: number) => string; opacity?: number;
}) {
  return (
    <>
      {runs.map((r, i) => {
        const lb = lineBox(fam, r.size, r.weight);
        return (
          <span key={i} className={`${s.run} ${fam === 'D' ? s.display : s.sans}`}
            style={{ left: r.x + dx, top: base - lb.asc + dy, lineHeight: `${lb.h}px`, fontSize: r.size, fontWeight: r.weight, opacity,
              color: r.mark && accent ? accent(r.mark) : ink }}>{r.text}</span>
        );
      })}
    </>
  );
}

const K = RC.card;

function Notif({ t, v }: { t: number; v: Values }) {
  const f = notifFrame(t), b = notifBox(v.notif);
  if (!f) return null;
  return (
    <div className={s.notif} style={{ '--w': `${b.w}px`, '--ax': `${b.ax}px`, '--ay': `${b.ay}px`, opacity: f.a, transform: `scale(${f.s})` } as CSSProperties}>
      <div className={s.notifCard} />
      <div className={s.notifBorder} />
      {v.icon && <img className={s.notifIcon} src={v.icon} alt="" />}
      {b.lines.map((l, i) => <RunsView key={i} runs={l.runs} base={l.base} fam="S" ink="var(--text)" />)}
    </div>
  );
}

function Receipt({ t, v }: { t: number; v: Values }) {
  const b = t >= K.show ? burstFrame(t) : null;
  if (!b) return null;
  return (
    <div className={s.receipt} style={{ clipPath: b.blobs ? `path('${blobsD(b.blobs)}')` : undefined }}>
      <div className={s.receiptZoom} style={{ transform: `scale(${b.s})` }}>
        <div className={s.receiptCard} />
        <div className={s.receiptBorder} />
        {receiptFrame(v.receipt, t, v.flash).map((g, i) => {
          const lb = lineBox('S', g.size, g.weight);
          return <span key={i} className={`${s.receiptText} ${g.weight === 700 ? s.value : s.label}`}
            style={{ left: g.x, top: g.base - lb.asc, lineHeight: `${lb.h}px`, fontSize: g.size, color: g.color }}>{g.text}</span>;
        })}
      </div>
    </div>
  );
}

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const A = t < RC.cut;
  return (
    <div className={s.root}>
      {A ? <Footage key="a" url={v.bgA} video={v.videoA} t={t} W={RC.W} H={RC.H} z={{ s: 1, cx: 0, cy: 0 }} />
        : <Footage key="b" url={v.bgB} video={v.videoB} t={t} t0={RC.cut} W={RC.W} H={RC.H} z={zoomB(t)} />}
      {A ? <Notif t={t} v={v} /> : <Receipt t={t} v={v} />}
      <img className={s.logo} src={assets.logo} alt="" />
    </div>
  );
}
