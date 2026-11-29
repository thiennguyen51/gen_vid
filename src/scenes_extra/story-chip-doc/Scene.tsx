/* Design (React) version of the story headline (shared.ts: layout + motion; scene.module.css: fixed styling). */
import { useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { stripesCss, useFontsVersion } from '../../scenes/_momo/Cover';
import { chipStripes } from '../../scenes/_momo/motion';
import { H, W, chipStripe, headlineFrame, headlineLayout, lineBox, sizeOf, stepOf, type ChipPiece, type Fam, type ScriptPiece } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import s from './scene.module.css';
import { Dim } from '../../scenes/_kit/dim';

/** text placed by its baseline (.txt + .d / .sig); color / className: its colour, inline or from a class */
function Txt({ x, base, fam, size, color, opacity, className, children }:
  { x: number; base: number; fam: Fam; size: number; color?: string; opacity?: number; className?: string; children: string }) {
  const lb = lineBox(fam, size);
  return (
    <span className={`${s.txt} ${fam === 'D' ? s.d : s.sig}${className ? ' ' + className : ''}`}
      style={{ left: x, top: base - lb.asc, '--fs': `${size}px`, '--lh': `${lb.h}px`, color, opacity } as CSSProperties}>{children}</span>
  );
}

/** background video (optional): shows the frame at scene time t (seek, no playback) */
function BgVideo({ url, t }: { url: string; t: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    const v = ref.current; if (!v || v.readyState < 1) return;
    const vt = Math.min(t, Math.max(0, v.duration - .001));
    if (Math.abs(v.currentTime - vt) > 1e-3) v.currentTime = vt;
  });
  return <video ref={ref} className={s.bg} src={url} muted playsInline preload="auto" />;
}

function Chip({ c, accent }: { c: ChipPiece; accent: string }) {
  const b = c.box, st = chipStripes(b.h), r = Math.min(st.radius, c.open.w / 2);
  if (c.open.w <= 0) return null;
  return (
    <div className={s.chip} style={{ left: c.open.x, top: b.top, width: c.open.w, height: b.h, borderRadius: r }}>
      <div className={s.face} style={{ left: b.x - c.open.x, width: b.w, height: b.h, background: stripesCss(accent, chipStripe(accent), st) }} />
      {c.text && <Txt x={b.textX - c.open.x} base={c.text.base - b.top} fam="D" size={b.size} className={s.chipText}>{c.text.s}</Txt>}
    </div>
  );
}

function Script({ p }: { p: ScriptPiece }) {
  const part = ([a, z]: [number, number], ghost: boolean) => (
    <div className={ghost ? `${s.part} ${s.ghost}` : s.part} style={{ left: a, width: z - a }}>
      <Txt x={p.x - a} base={p.base} fam="SIG" size={p.size} className={s.script}>{p.text}</Txt>
    </div>
  );
  return <>{p.ghost && part(p.ghost, true)}{p.full && part(p.full, false)}</>;
}

function Story({ t, values: v }: { t: number; values: Values }) {
  const fv = useFontsVersion();
  const lines = useMemo(() => headlineLayout(v.line1, v.line2, stepOf(v.step), sizeOf(v.size)), [v.line1, v.line2, v.step, v.size, fv]);   // eslint-disable-line react-hooks/exhaustive-deps
  const f = headlineFrame(lines, t, v.accent);
  return (
    <div className={s.story} style={{ '--accent': v.accent } as CSSProperties}>
      {v.video ? <BgVideo url={v.video} t={t} /> : v.image && <img className={s.bg} src={v.image} alt="" />}
      <Dim dim={v.dim} w={W} h={H} />
      {f.texts.map((p, i) => <Txt key={'t' + i} x={p.x} base={p.base} fam={p.fam} size={p.size} color={p.color}>{p.text}</Txt>)}
      {f.chips.map((c, i) => <Chip key={'c' + i} c={c} accent={v.accent} />)}
      {f.scripts.map((p, i) => <Script key={'s' + i} p={p} />)}
    </div>
  );
}

export const Scene = ({ t, values }: SceneProps<Values>) => <div className={s.root}><Story t={t} values={fromSet(values, SET)} /></div>;
