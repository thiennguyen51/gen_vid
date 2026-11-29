/* Design (React) version. Fixed styling: scene.module.css; every value that moves comes from shared.ts as a function
   of t (applied inline). */
import { useId, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { lineBox } from '../../scenes/_momo/layout';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { STRIPES_D, STRIPE_FADE, TEXT, W, H, bandCells, cardD, cardIn, headLines, headSize, lineIn, textColor } from './shared';
import s from './scene.module.css';

export function Scene({ t, assets, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const id = useId().replace(/:/g, '');
  const c = cardIn(t), lines = headLines(v.headline), size = headSize(lines), lh = TEXT.lh * size / TEXT.size;
  const lb = lineBox('D', size), col = textColor(t, v.blink);
  const x0 = STRIPE_FADE[0][0], x1 = STRIPE_FADE[STRIPE_FADE.length - 1][0];
  // absolute: a relative url() in a custom property resolves against the stylesheet using var() (assets/ in the build)
  const cell = `url(${new URL(assets.bandCell, document.baseURI).href})`;
  return (
    <div className={s.root} style={{ '--size': `${size}px`, '--cell': cell } as CSSProperties}>
      {/* stripes: one path of sine bands, filled with a gradient that fades toward the left */}
      <svg className={s.layer} width={W} height={H}>
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x0} y1={0} x2={x1} y2={0}>
            {STRIPE_FADE.map(([x, a]) => <stop key={x} className={s.fade} offset={(x - x0) / (x1 - x0)} stopOpacity={a} />)}
          </linearGradient>
        </defs>
        <path d={STRIPES_D} fill={`url(#${id})`} />
      </svg>

      {/* card: notched outline (left edge moving), KV object-fit: cover in the rest box, zoomed about the anchor */}
      <div className={s.card} style={{ clipPath: `path('${cardD(c.L)}')` }}>
        {v.kv && <img className={s.kv} src={v.kv} alt="" style={{ transform: `scale(${c.s})` }} />}
      </div>

      {v.gameLogo && <img className={s.gameLogo} src={v.gameLogo} alt="" />}
      <img className={s.logo} src={assets.logo} alt="" />

      {/* headline: each line rises + fades in, all lines share the blink colour; line box measured for the fitted size */}
      {lines.map((l, i) => {
        const f = lineIn(i, t);
        return f.a > 0 && (
          <span key={i} className={s.line} style={{ top: TEXT.base0 + i * lh - lb.asc + f.dy, lineHeight: `${lb.h}px`, color: col, opacity: f.a }}>{l}</span>
        );
      })}

      {/* bands: solid cells or the "momo" texture cell (drawn 0.5 px larger) */}
      {bandCells(t).map((b, i) => (
        <div key={i} className={`${s.cell} ${b.solid ? s.solid : s.tex}`} style={{ left: b.x, top: b.y, width: b.w + .5, height: b.h + .5 }} />
      ))}
    </div>
  );
}
