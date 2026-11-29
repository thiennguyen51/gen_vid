/* Design version: footage + caption card. Fixed styling: scene.module.css; positions / motion: shared.ts. canvas.ts
   draws the same things. */
import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { DOC, WAVE, barSolid, calloutFrame, lineBox, planOf, timingOf, texCss, wavesD, type CardGeom, type Frame, type Piece } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import s from './scene.module.css';
import { Dim } from '../../scenes/_kit/dim';

const rect = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h });
/** the frame size, read by the CSS as --fw / --fh */
const frame = (W: number, H: number) => ({ '--fw': `${W}px`, '--fh': `${H}px` }) as CSSProperties;

/** footage: the video (seeked to `vt`, no playback) when set, else the still — object-fit: cover over the frame */
function Footage({ img, video, vt, W, H }: { img: string; video: string; vt: number; W: number; H: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    const v = ref.current;
    if (v && v.readyState >= 1 && Math.abs(v.currentTime - vt) > 1e-3) v.currentTime = Math.min(vt, Math.max(0, (v.duration || vt) - .01));
  });
  const st = frame(W, H);
  if (video) return <video ref={ref} className={s.footage} src={video} muted playsInline preload="auto" style={st} onLoadedData={e => { e.currentTarget.currentTime = vt; }} />;
  return img ? <img className={s.footage} src={img} alt="" style={st} /> : <div className={`${s.footage} ${s.blank}`} style={st} />;
}

function Text({ p }: { p: Piece }) {
  const lb = lineBox(p.size, p.weight);
  return <span className={s.text} style={{ left: p.x, top: p.base - lb.asc, lineHeight: `${lb.h}px`, fontSize: p.size, fontWeight: p.weight, color: p.color }}>{p.text}</span>;
}

/** bar cells (2 columns), each solid or the "momo" texture */
function Bar({ bar, solid, color }: { bar: CardGeom['bar']; solid: boolean[]; color: string }) {
  const tex = texCss(bar.cw, bar.ch);
  return <>{Array.from({ length: bar.rows * 2 }, (_, i) => (
    <div key={i} className={s.cell} style={{ ...rect(bar.x + (i & 1) * bar.cw, bar.y + (i >> 1) * bar.ch, bar.cw, bar.ch + .5), background: solid[i] ? color : tex }} />
  ))}</>;
}

/** the card at one frame: white rounded box (clips the bar), rows clipped to bar → card edge; whole thing faded as one */
function Card({ f, solid, barColor, waves, W, H }: { f: Frame; solid: boolean[]; barColor: string; waves: boolean; W: number; H: number }) {
  const gid = useId();
  if (!f.card || f.alpha <= 0) return null;
  const c = f.card, k = f.clip;
  return (
    <div className={s.layer} style={{ ...frame(W, H), opacity: f.alpha }}>
      <div className={s.card} style={{ ...rect(c.x, c.y, c.w, c.h), borderRadius: c.r }}>
        <div className={s.unclip} style={{ left: -c.x, top: -c.y }}>
          {waves && (
            <svg className={s.waves}>
              <defs>
                <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={c.x + c.w * WAVE.fade0} y1={0} x2={c.x + c.w * WAVE.fade1} y2={0}>
                  <stop offset="0" className={s.wave0} /><stop offset="1" className={s.wave1} />
                </linearGradient>
              </defs>
              <path className={s.wave} d={wavesD(c.x, c.y, c.w, c.h)} stroke={`url(#${gid})`} />
            </svg>
          )}
          {f.bar && <Bar bar={f.bar} solid={solid} color={barColor} />}
        </div>
      </div>
      <div className={s.clip} style={rect(k.x0, k.y0, Math.max(0, k.x1 - k.x0), k.y1 - k.y0)}>
        <div className={s.unclip} style={{ left: -k.x0, top: -k.y0 }}>
          {f.pieces.map((p, i) => <Text key={i} p={p} />)}
        </div>
      </div>
    </div>
  );
}

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const plan = planOf(DOC, v.captions, ...timingOf(v.captions, v.each)), f = calloutFrame(plan, t, v);
  return (
    <div className={s.root}>
      <Footage img={v.footage} video={v.video} vt={t} W={DOC.W} H={DOC.H} />
      <Dim dim={v.dim} w={DOC.W} h={DOC.H} />
      <Card f={f} solid={f.bar ? barSolid(f.tick, f.bar.rows) : []} barColor={v.bar} waves={false} W={DOC.W} H={DOC.H} />
    </div>
  );
}
