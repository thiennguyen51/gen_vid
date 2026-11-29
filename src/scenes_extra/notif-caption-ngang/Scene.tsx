/* Design version: frame + footage in the notched card, bands, logo (+ badge), notification, captions (shared.ts;
   fixed styling: scene.module.css). Inline: what changes per frame (band cells, pop, caption glyphs) and what is measured
   from the text / badge image (notif box, notch, badge width). */
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { notchD } from '../../scenes/_momo/layout';
import { BAND, bandPattern } from '../../scenes/_momo/motion';
import { useFontsVersion, useImageSize } from '../../scenes/_momo/Cover';
import { CP, bandTick, captionFrame, clipTime, frameSpec, lineBox, notifBox, notifPop, type Fam, type Placed, type Zoom } from './shared';
import type { Values } from './config';
import s from './scene.module.css';
import { Dim } from '../../scenes/_kit/dim';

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

function Bands({ t, url }: { t: number; url: string }) {
  const k = bandTick(t);
  return (
    <div className={s.bands}>
      {BAND.groups.map((gy, g) => bandPattern(k + 1, g === 0 ? 0 : 1).map((solid, i) => (
        <div key={`${g}-${i}`} className={`${s.cell} ${solid ? s.solid : s.tex}`}
          style={{ left: (i & 1) * BAND.cw, top: gy + (i >> 1) * BAND.ch, backgroundImage: solid ? undefined : `url(${url})` }} />
      )))}
    </div>
  );
}

function Notif({ t, v }: { t: number; v: Values }) {
  const p = notifPop(t), b = notifBox(v.notif);
  if (!p || p.a <= 0) return null;
  return (
    <div className={s.notif} style={{ '--w': `${b.w}px`, '--h': `${b.h}px`, '--ax': `${b.ax}px`, '--ay': `${b.ay}px`,
      opacity: p.a, transform: `scale(${p.s})` } as CSSProperties}>
      <div className={s.notifCard} />
      <div className={s.notifBorder} />
      {v.icon && <img className={s.notifIcon} src={v.icon} alt="" />}
      {b.lines.map((l, i) => <RunsView key={i} runs={l.runs} base={l.base} fam="S" ink="var(--text)" accent={() => 'var(--bold)'} />)}
    </div>
  );
}

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const badge = useImageSize(v.badge), bw = badge ? badge.w * CP.badge.h / badge.h : 0;
  const lb = lineBox('D', CP.cap.size);
  return (
    <div className={s.root}>
      <img className={s.frame} src={assets.frame} alt="" />
      <div className={s.scene} style={{ '--notch': `path('${notchD(frameSpec(bw), CP.frameR)}')` } as CSSProperties}>
        <Footage url={t >= CP.cut && v.bg2 ? v.bg2 : v.bg} video={v.video} t={t} W={CP.W} H={CP.H} z={{ s: 1, cx: 0, cy: 0 }} />
        <Dim dim={v.dim} w={CP.W} h={CP.H} />
      </div>
      <Bands t={t} url={assets.bands} />
      <img className={s.logo} src={assets.logo} alt="" />
      {v.badge && badge && <img className={s.badge} src={v.badge} alt="" style={{ width: bw }} />}
      <Notif t={t} v={v} />
      {captionFrame(v.caption1, v.caption2, t).map((g, i) => {
        const span = <span className={s.cap} style={{ left: g.x, top: g.base - lb.asc, lineHeight: `${lb.h}px`, color: g.color }}>{g.text}</span>;
        return g.clipBottom === undefined ? <div key={i}>{span}</div>
          : <div key={i} className={s.mask} style={{ height: g.clipBottom }}>{span}</div>;
      })}
    </div>
  );
}
