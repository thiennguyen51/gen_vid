/* Design (React) version: the display list of buildScene() (shared.ts) as one SVG (absolute px of the frame).
   Geometry, motion and gradients come from the list; constant presentation from scene.module.css (each node names its
   rules in `cls`). */
import { useId, type CSSProperties, type ReactNode } from 'react';
import type { SceneProps } from '../_kit/types';
import { useFontsVersion, useImageSize } from '../_momo/Cover';
import { SPECS, buildScene, fontStr, themeOf, type Fmt, type Node, type Paint } from './shared';
import type { Values } from './config';
import s from './scene.module.css';

const classes = (cls: string) => cls.split(' ').map(c => s[c]).join(' ');

function render(nodes: Node[], id: string, defs: ReactNode[], key = 'n'): ReactNode[] {
  // css: the node has a rule, which gives its solid colours — only gradients (paint servers built here) stay attributes
  const paint = (p: Paint | undefined, k: string, css = false) => {
    if (!p) return css ? undefined : 'none';
    if (typeof p === 'string') return css ? undefined : p;
    const gid = `${id}-${k}`;
    const stops = p.stops.map(([o, c], i) => <stop key={i} offset={o} stopColor={c} />);
    defs.push('lin' in p
      ? <linearGradient key={gid} id={gid} gradientUnits="userSpaceOnUse" x1={p.lin[0]} y1={p.lin[1]} x2={p.lin[2]} y2={p.lin[3]}>{stops}</linearGradient>
      : <radialGradient key={gid} id={gid} gradientUnits="userSpaceOnUse" cx={p.rad[0]} cy={p.rad[1]} r={p.rad[2]}>{stops}</radialGradient>);
    return `url(#${gid})`;
  };
  return nodes.map((n, i) => {
    const k = `${key}-${i}`;
    switch (n.t) {
      case 'g': {
        let clip: string | undefined;
        if (n.clip) { const cid = `${id}-c${k}`; defs.push(<clipPath key={cid} id={cid}><path d={n.clip} /></clipPath>); clip = `url(#${cid})`; }
        const inner = <g clipPath={clip} opacity={n.a ?? 1}>{render(n.kids, id, defs, k)}</g>;
        return <g key={k} transform={n.m ? `matrix(${n.m.join(' ')})` : undefined}>{inner}</g>;
      }
      case 'path':
        return n.cls
          ? <path key={k} d={n.d} className={classes(n.cls)} style={n.vars as CSSProperties} fill={paint(n.fill, k + 'f', true)} stroke={paint(n.stroke, k + 's', true)} />
          : <path key={k} d={n.d} fill={paint(n.fill, k + 'f')} stroke={paint(n.stroke, k + 's')} strokeWidth={n.lw}
            strokeLinecap={n.cap ?? 'butt'} strokeLinejoin={n.join ?? 'miter'} style={n.blend ? { mixBlendMode: n.blend } : undefined} />;
      case 'text':
        return n.cls
          ? <text key={k} x={n.x} y={n.y} className={classes(n.cls)} style={n.vars as CSSProperties} fill={paint(n.fill, k, true)}>{n.s}</text>
          : <text key={k} x={n.x} y={n.y} fill={paint(n.fill, k)} style={{ font: fontStr(n.font.fam, n.font.size, n.font.weight) }}>{n.s}</text>;
      case 'img':
        return n.src
          ? <svg key={k} className={s.cell} x={n.x} y={n.y} width={n.w} height={n.h} viewBox={n.src.join(' ')} preserveAspectRatio="none"><image href={n.href} width={54} height={947} /></svg>
          : <image key={k} href={n.href} x={n.x} y={n.y} width={n.w} height={n.h} preserveAspectRatio="none" />;
    }
  });
}

function EndCard({ fmt, t, values: v }: SceneProps<Values> & { fmt: Fmt }) {
  useFontsVersion();
  const id = useId().replace(/:/g, ''), S = SPECS[fmt], footer = useImageSize(v.footer);
  const defs: ReactNode[] = [];
  const body = render(buildScene(fmt, v, t, footer, v.logo), id, defs);
  return (
    <svg className={themeOf(v) === 'dark' ? `${s.svg} ${s.dark}` : s.svg} width={S.W} height={S.H} viewBox={`0 0 ${S.W} ${S.H}`}>
      <defs>{defs}</defs>
      {body}
    </svg>
  );
}

export const Scene = (p: SceneProps<Values>) => <div className={s.root}><EndCard fmt="ngang" {...p} /></div>;
