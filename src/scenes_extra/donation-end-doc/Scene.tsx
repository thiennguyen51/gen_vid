/* Design (React) version of the donation end card (shared.ts: geometry + motion; scene.module.css: fixed styling). */
import { useId, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { mix } from '../../scenes/_kit/anim';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { BAND_FADE, BANDS_D, CARD_D, CARD_STITCH, ECG_D, HEART, HEART_D, HEART_STITCH, H, PEOPLE, STITCH_D, STITCH_INK, TEXT, W,
  ecgTrim, heartScale, lineBox, measure, peopleDx, textDy, type Fam, groundOf } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import s from './scene.module.css';

const CARD_PATH = `path('${CARD_D}')`;

/** text placed by its baseline (.txt + .d / .sig); color / className: its colour, inline or from a class */
function Txt({ x, base, fam, size, color, opacity, className, children }:
  { x: number; base: number; fam: Fam; size: number; color?: string; opacity?: number; className?: string; children: string }) {
  const lb = lineBox(fam, size);
  return (
    <span className={`${s.txt} ${fam === 'D' ? s.d : s.sig}${className ? ' ' + className : ''}`}
      style={{ left: x, top: base - lb.asc, '--fs': `${size}px`, '--lh': `${lb.h}px`, color, opacity } as CSSProperties}>{children}</span>
  );
}

function Person({ slot, cls, url, dx }: { slot: typeof PEOPLE.left; cls: string; url: string; dx: number }) {
  const sh = slot.shadow;
  return (
    <div className={s.layer} style={{ transform: `translateX(${dx}px)` }}>
      <svg width={W} height={H} className={s.layer}><ellipse className={s.shadow} cx={sh.cx} cy={sh.cy} rx={sh.rx} ry={sh.ry} /></svg>
      {url && <img className={`${s.figure} ${cls}`} src={url} alt="" />}
    </div>
  );
}

function Donation({ t, assets, values: v }: { t: number; assets: Record<string, string>; values: Values }) {
  useFontsVersion();
  const id = useId().replace(/:/g, ''), sc = heartScale(t), trim = ecgTrim(t), people = t >= PEOPLE.t0;
  const hx = `translate(${HEART.ax} ${HEART.ay}) scale(${sc}) translate(${-HEART.ax} ${-HEART.ay})`;     // heart group: scale about the anchor
  const lines = [v.line1, v.line2].map(l => l.trim());
  const gr = groundOf(v.theme);
  const vars = { '--outer': gr.outer, '--band': gr.band, '--card': v.card, '--heart': v.heart, '--outline': v.outline, '--card-path': CARD_PATH,
    '--card-stitch': mix(v.card, STITCH_INK, CARD_STITCH.k), '--heart-stitch': mix(v.heart, STITCH_INK, HEART_STITCH.k) } as CSSProperties;
  return (
    <div className={s.donation} style={vars}>
      {/* outer bands, fading in toward the right edge */}
      <svg width={W} height={H} className={s.layer}>
        <defs>
          <linearGradient id={id + 'b'} gradientUnits="userSpaceOnUse" x1={BAND_FADE.x0} y1={0} x2={BAND_FADE.x1} y2={0}>
            <stop offset="0" className={s.fade0} /><stop offset="1" className={s.fade1} />
          </linearGradient>
        </defs>
        <path d={BANDS_D} fill={`url(#${id}b)`} />
      </svg>
      {/* card: everything inside is clipped to the notched shape */}
      <div className={s.card}>
        <svg width={W} height={H} className={s.layer}>
          <defs><clipPath id={id + 'h'}><path d={HEART_D} transform={hx} /></clipPath></defs>
          <path className={s.cardStitch} d={STITCH_D} />
          <path className={s.heart} d={HEART_D} transform={hx} />
          <g clipPath={`url(#${id}h)`}>
            <path className={s.heartStitch} d={STITCH_D} />
          </g>
          <g transform={hx}>
            <path className={s.outline} d={HEART_D} />
            {trim && <path className={s.ecg} d={ECG_D} strokeDasharray={`${trim[1] - trim[0]} 100000`} strokeDashoffset={-trim[0]} />}
          </g>
        </svg>
        {lines.map((l, i) => l && t >= TEXT.starts[i] && <Txt key={i} x={TEXT.cx - measure(l, 'D', TEXT.size) / 2} base={TEXT.bases[i] + textDy(t, i)} fam="D" size={TEXT.size} className={s.headline}>{l}</Txt>)}
        {people && <Person slot={PEOPLE.left} cls={s.piggy} url={v.left} dx={peopleDx(t, PEOPLE.left.dx0)} />}
        {people && <Person slot={PEOPLE.right} cls={s.kid} url={v.right} dx={peopleDx(t, PEOPLE.right.dx0)} />}
      </div>
      <img className={s.logo} src={assets.logo} alt="" />
      {v.badge && <img className={s.badge} src={v.badge} alt="" />}
    </div>
  );
}

export const Scene = ({ t, assets, values }: SceneProps<Values>) => <div className={s.root}><Donation t={t} assets={assets} values={fromSet(values, SET)} /></div>;
