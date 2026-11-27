import type { SceneProps } from '../_kit/types';
import type { Values } from './config';
import { blobs } from './shared';
import s from './scene.module.css';

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  return (
    <div className={s.root}>
      {blobs(t).map((b, i) => (
        <div key={i} className={s.blob} style={{ left: b.x - b.r, top: b.y - b.r, width: b.r * 2, height: b.r * 2, background: b.color }} />
      ))}
      <div className={s.card} />
      <div className={s.text}>
        <div className={s.line}><div className={`${s.in} ${s.in1}`}><span className={s.chip}>{v.chip}</span></div></div>
        <div className={s.line}><div className={`${s.in} ${s.in2}`}>{v.title}</div></div>
        <div className={s.sub}>{v.sub}</div>
      </div>
      <img className={s.logo} src={assets.logo} alt="" />
    </div>
  );
}
