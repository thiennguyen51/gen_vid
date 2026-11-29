import type { CSSProperties } from 'react';
import type { SceneProps } from '../_kit/types';
import { ASSET, LOGOS } from '../_momo/layout';
import { Background } from '../_momo/Cover';
import { MomoLookContext, momoLook } from '../_momo/look';
import { StepCard } from '../_momo/Step';
import { outroAt } from '../_momo/outro';
import type { Values } from './config';
import s from './scene.module.css';

const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h });

export function Scene({ t, values: v }: SceneProps<Values>) {
  const o = outroAt(t), L = o.logo;
  return (
    <MomoLookContext.Provider value={momoLook(v.theme)}>
    <div className={s.root}>
      <Background t={t} />
      <StepCard a={o.card.a} s={o.card.s} />
      {o.badge > 0 && v.badge && <img src={v.badge} alt="" style={{ ...box(LOGOS.badgeX, LOGOS.y, LOGOS.badgeW, LOGOS.badgeH), objectFit: 'contain', objectPosition: 'left center', opacity: o.badge }} />}
      {/* the logo as two halves ("mo" / "mo") that move apart and bounce */}
      <div style={{ ...box(L.x, L.y + L.top, L.w, L.h / 2), overflow: 'hidden', opacity: L.a }}>
        <img src={ASSET.logo} alt="" style={box(0, 0, L.w, L.h)} />
      </div>
      <div style={{ ...box(L.x, L.y + L.h / 2 + L.bot, L.w, L.h / 2), overflow: 'hidden', opacity: L.a }}>
        <img src={ASSET.logo} alt="" style={box(0, -L.h / 2, L.w, L.h)} />
      </div>
    </div>
    </MomoLookContext.Provider>
  );
}
