/* Design version: footage, text rows, "Ví Trả Sau" pill. Fixed styling: scene.module.css; positions: shared.ts.
   canvas.ts draws the same things. */
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { LOGO_WHITE, layoutOf, lineBox, type Piece, type pillGeom } from './shared';
import type { Values } from './config';
import s from './scene.module.css';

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

/** "Ví Trả Sau" pill: white part (soft pink edges) with the label, pink square with the white momo logo, light ring */
function Pill({ g, label, ink, logo }: { g: ReturnType<typeof pillGeom>; label: string; ink: string; logo: string }) {
  const lb = lineBox(g.size, 700);
  return (
    <div className={s.pill} style={{ ...rect(g.x, g.y, g.w, g.h), borderRadius: g.r, '--ink': ink } as CSSProperties}>
      <span className={s.label} style={{ left: g.textX - g.x, top: g.base - g.y - lb.asc, lineHeight: `${lb.h}px`, fontSize: g.size }}>{label}</span>
      <div className={s.square} style={{ left: g.sq.x - g.x, width: g.sq.w }} />
      <img className={s.logo} src={logo} alt="" style={rect(g.logo.x - g.x, g.logo.y - g.y, g.logo.w, g.logo.h)} />
    </div>
  );
}

/* The source cuts straight to this frame (text, pill and footage together) — nothing animates but the footage. */
export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const L = layoutOf(v);
  return (
    <div className={s.root}>
      <Footage img={v.footage} video={v.video} vt={t} W={1920} H={1080} />
      {L.pieces.map((p, i) => <Text key={i} p={p} />)}
      <Pill g={L.pill} label={v.label} ink={'#000000'} logo={LOGO_WHITE} />
    </div>
  );
}
