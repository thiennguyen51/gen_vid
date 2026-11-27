import type { CSSProperties } from 'react';
import type { SceneProps } from '../_kit/types';
import { ASSET } from '../_momo/layout';
import { useImageSize } from '../_momo/Cover';
import { Bands, Waves, logoRect } from '../_banner/Banner';
import { themeOf } from '../_banner/layout';
import { S, endDocAt } from './shared';
import type { Values } from './config';
import s from './scene.module.css';

const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h });

export function Scene({ t, values: v }: SceneProps<Values>) {
  const th = themeOf(v.theme), o = endDocAt(t), L = o.logo, lr = logoRect('doc', useImageSize(v.logo));
  return (
    <div className={s.root} style={{ width: S.W, height: S.H, background: th.bg }}>
      <Waves fmt="doc" th={th} />
      <Bands fmt="doc" t={t} />
      {v.logo && lr && o.service > 0 && <img src={v.logo} alt="" style={{ ...box(lr.x, lr.y, lr.w, lr.h), opacity: o.service }} />}
      {/* the momo logo as two halves ("mo" / "mo") that move apart and bounce */}
      <div style={{ ...box(L.x, L.y + L.top, L.w, L.h / 2), overflow: 'hidden', opacity: L.a }}>
        <img src={ASSET.logo} alt="" style={box(0, 0, L.w, L.h)} />
      </div>
      <div style={{ ...box(L.x, L.y + L.h / 2 + L.bot, L.w, L.h / 2), overflow: 'hidden', opacity: L.a }}>
        <img src={ASSET.logo} alt="" style={box(0, -L.h / 2, L.w, L.h)} />
      </div>
    </div>
  );
}
