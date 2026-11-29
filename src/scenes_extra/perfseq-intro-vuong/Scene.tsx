/* Design (React) version of the question-intro card. Geometry / motion: shared.ts; fixed styling: scene.module.css. */
import type { CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { mix } from '../../scenes/_kit/anim';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { useImageUrl } from '../../scenes/_kit/recolor';
import { IN, IN_FILL, chipW, introLook, exitS, introPath, introRows, openS, rowColor, rowDy, runAt, scriptBox, scriptFont, scriptK, typedN } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import s from './scene.module.css';

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const T = IN.text, rows = introRows(v.headline), es = exitS(t);
  const L = introLook(v.theme), set = useImageUrl(L.fill), fill = v.fill === IN_FILL ? set : v.fill;
  const vars = { '--chip': v.chip, '--chipStripe': mix(v.chip, '#000000', .15), background: L.bg } as CSSProperties;
  return (
    <div className={s.root} style={vars}>
      <div className={s.card} style={{ transform: `scale(${es})` }}>
        <div className={s.clip} style={{ clipPath: `path('${introPath(openS(t))}')` }}>
          {v.fill && fill && <img src={fill} alt="" className={s.fill} />}
          {rows.map(r => r.segs.map((g, k) => {
            const key = `${r.i}-${k}`, c = rowColor(t, r.i, v.ink, L.flash), base = r.base + rowDy(t, r.i);
            if (!c) return null;
            if (g.kind === 'chip') {
              const typed = r.i ? g.text : g.text.slice(0, typedN(t, g.text.length)), y = r.base - T.chip.up * T.size;
              return (
                <div key={key}>
                  <div className={s.chip} style={{ left: g.x, top: y, width: chipW(typed) }} />
                  <span className={`${s.run} ${s.chipText}`} style={runAt({ x: g.x + T.chip.pad * T.size, base: r.base, f: T.f, size: T.size, weight: T.w })}>{typed}</span>
                </div>
              );
            }
            if (g.kind === 'script') {
              const k1 = scriptK(t, r.i), S = IN.script.size, lb = scriptBox(S);
              return (
                <div key={key} className={s.write} style={{ left: g.x - 12, top: base - S * 1.2, width: (g.w + 24) * k1 }}>
                  <span className={s.script} style={{ top: S * 1.2 - lb.asc, height: lb.h, font: scriptFont(S), color: L.script }}>{g.text}</span>
                </div>
              );
            }
            return <span key={key} className={s.run} style={{ ...runAt({ x: g.x, base, f: T.f, size: T.size, weight: T.w }), color: c }}>{g.text}</span>;
          }))}
        </div>
      </div>
      {v.camp && <img src={v.camp} alt="" className={s.camp} />}
      {v.logo && <img src={v.logo} alt="" className={s.logo} />}
    </div>
  );
}
