/* Design (React) version of the notice. Fixed styling: scene.module.css; positions shared with the canvas and the
   motion (everything computed from t, applied inline): shared.ts. */
import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { palette } from '../../scenes/_banner/layout';
import {
  CHEVRON, DOT, H, STRIPES, W, bandFlip, bulletReveal, bulletT0, fontBul, fontHead, headColor, headReveal, lineBox, noticeLayout,
  panelIn, panelPts, stripeColor, stripesD,
} from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import s from './scene.module.css';

const STRIPES_D = stripesD();
const poly = (P: [number, number][]) => `polygon(${P.map(([x, y]) => `${x}px ${y}px`).join(', ')})`;

/** one run of text (font from its class), baseline at `base` (+ dy): top / line-height from the measured line box of `font` */
function Text({ className, font, x, base, dy, color, opacity, children }: { className: string; font: string; x?: number; base: number; dy: number; color?: string; opacity: number; children: string }) {
  const lb = lineBox(font);
  return <span className={className} style={{ left: x, top: base - lb.asc + dy, lineHeight: `${lb.h}px`, color, opacity }}>{children}</span>;
}

/** the clip, seeked to t (no playback) */
function ArtVideo({ url, t, style }: { url: string; t: number; style: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  const seek = (el: HTMLVideoElement) => {
    const vt = Math.min(t, Math.max(0, (el.duration || 0) - .001));
    if (Math.abs(el.currentTime - vt) > 1e-3) el.currentTime = vt;
  };
  useLayoutEffect(() => { const el = ref.current; if (el && el.readyState >= 1) seek(el); });
  return <video ref={ref} className={s.art} src={url} muted playsInline preload="auto" onLoadedMetadata={e => seek(e.currentTarget)} style={style} />;
}

export function Scene({ t, assets, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const id = useId();
  const L = noticeLayout(v.kicker, v.title, v.bullets), hasKicker = L.head.some(r => r.kicker);
  const p = panelIn(t), [fx, fy] = bandFlip(t);
  const br = bulletReveal(t, bulletT0(L.head.length - (hasKicker ? 1 : 0)));
  const zoom: CSSProperties = { transform: `scale(${p.s})` };   // .art, about its transform-origin
  return (
    <div className={s.root} style={{ '--bg': palette(v.theme).bg, '--accent': v.accent, '--stripe': stripeColor(palette(v.theme).bg) } as CSSProperties}>
      <svg className={s.layer} width={W} height={H}>
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={STRIPES.x0} y1={0} x2={STRIPES.x1} y2={0}>
            <stop offset="0" className={s.fade0} /><stop offset="1" className={s.fade1} />
          </linearGradient>
        </defs>
        <path d={STRIPES_D} fill={`url(#${id})`} />
      </svg>
      <div className={`${s.layer} ${s.panel}`} style={{ clipPath: poly(panelPts(p.bodyL, p.stripL)) }}>
        {v.artVideo ? <ArtVideo url={v.artVideo} t={t} style={zoom} /> : v.art && <img className={s.art} src={v.art} alt="" style={zoom} />}
      </div>
      <img className={s.bands} src={assets.bands} alt="" style={{ transform: `scale(${fx}, ${fy})` }} />
      <img className={s.logo} src={assets.logo} alt="" />
      {L.head.map(r => {
        const rv = headReveal(t, r.kicker, r.i - (hasKicker ? 1 : 0));
        return rv.a > 0 && (
          <Text key={r.i} className={r.kicker ? s.head : `${s.head} ${s.title}`} font={fontHead()} base={r.base} dy={rv.dy}
            color={r.kicker ? headColor(true, v.accent, rv.c) : undefined} opacity={rv.a}>{r.text}</Text>
        );
      })}
      {br.dot > 0 && (
        <svg className={s.layer} width={W} height={H}>
          {L.bullets.map(b => (
            <g key={b.i} transform={`translate(${DOT.cx} ${b.dotY}) scale(${br.dot})`}>
              <circle className={s.dot} r={DOT.r} />
              <polyline className={s.chevron} points={CHEVRON.pts.map(q => q.join(',')).join(' ')} />
            </g>
          ))}
        </svg>
      )}
      {br.a > 0 && L.bullets.flatMap(b => b.rows.flatMap((row, ri) => row.runs.map((r, k) => (
        <Text key={`${b.i}-${ri}-${k}`} className={r.bold ? `${s.bul} ${s.bold}` : s.bul} font={fontBul(r.bold)} x={r.x} base={row.base} dy={br.dy} opacity={br.a}>{r.text}</Text>
      ))))}
    </div>
  );
}
