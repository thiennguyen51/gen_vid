/* Design (React) version: shot → flat colour, lockup blurred / faded in, slow zoom-out (values from shared.ts);
   fixed styling in scene.module.css. */
import type { CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useImageSize } from '../../scenes/_momo/Cover';
import { palette } from '../../scenes/_banner/layout';
import { endAt, lockup } from './shared';
import type { Values } from './config';
import s from './scene.module.css';

const box = (b: { x: number; y: number; w: number; h: number }): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  const e = endAt(t), size = useImageSize(v.badge), L = lockup(v.badge ? size : null);
  return (
    <div className={s.root} style={{ '--color': palette(v.theme).wave } as CSSProperties}>
      {v.bg && <img className={s.shot} src={v.bg} alt="" />}
      <div className={s.overlay} style={{ opacity: e.overlay }} />
      <div className={s.lockup} style={{ opacity: e.alpha, filter: e.blur > 0 ? `blur(${e.blur}px)` : undefined, transform: `scale(${e.s})` }}>
        <img className={s.logo} src={assets.wordmark} alt="" style={box(L.logo)} />
        {L.badge && <img className={s.badge} src={v.badge} alt="" style={box(L.badge)} />}
      </div>
    </div>
  );
}
