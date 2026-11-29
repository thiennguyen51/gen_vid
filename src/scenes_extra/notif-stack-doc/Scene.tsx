/* Design version: footage + the notification stack (layout / motion: shared.ts; fixed styling: scene.module.css).
   Inline: what changes per frame (card top, layer opacity, zoom) and which fill / accent a card uses. */
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { ST, bgZoom, clipTime, groupZoom, lineBox, stackFrame, type Fam, type Placed, type StackCard, type Zoom } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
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

/* A line of placed runs (placeRuns): one absolutely placed span per run, baseline at `base`. The canvas draws the same
   runs with fillText at (x, base) — see drawRuns in canvas.ts. Fixed styling: .run in scene.module.css; `ink` / `accent`
   may be CSS colours or var(--…) set by the scene's CSS. */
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

const FILL = [s.fill0, s.fill1, s.fill2];   // ST.fills: newest / the one before / older

function Card({ c, icon, above }: { c: StackCard; icon: string; above?: StackCard }) {
  return (
    <div className={s.layer} style={{ opacity: c.a }}>
      <div className={`${s.card} ${FILL[ST.fills.indexOf(c.fill)]}`} style={{ top: c.y }}>
        {above && <div className={s.shadow} style={{ top: above.y - c.y }} />}
        {icon && <img className={s.icon} src={icon} alt="" />}
        {c.lines.map((l, j) => <RunsView key={j} runs={l.runs} base={l.base} dx={-c.x} dy={-c.y} fam="S" ink="var(--text)"
          accent={k => k === 2 && c.blink ? 'var(--flash)' : 'var(--money)'} />)}
      </div>
      <div className={s.border} style={{ top: c.y }} />
    </div>
  );
}

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const cards = stackFrame(v.messages, t), g = groupZoom(t);
  return (
    <div className={s.root} style={{ '--money': v.money, '--flash': v.flash } as CSSProperties}>
      <Footage url={v.bg} video={v.bgVideo} t={t} W={ST.W} H={ST.H} z={bgZoom(t)} />
      <Dim dim={v.dim} w={ST.W} h={ST.H} />
      <div className={s.group} style={{ transform: `scale(${g.s})` }}>
        {cards.map((c, k) => <Card key={c.i} c={c} icon={v.icon} above={cards[k + 1]} />)}
      </div>
    </div>
  );
}
