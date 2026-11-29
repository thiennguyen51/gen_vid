import type { SceneProps } from '../_kit/types';
import { TEXT_MV, coverRows } from '../_momo/layout';
import { Background, Bands, Khung, Logos, MainVisual, TextRows, useFontsVersion } from '../_momo/Cover';
import { MomoLookContext, momoLook } from '../_momo/look';
import type { Values } from './config';
import s from './scene.module.css';

export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const rows = coverRows(TEXT_MV, v.chip, v.title, v.sub);
  return (
    <MomoLookContext.Provider value={momoLook(v.theme)}>
    <div className={s.root}>
      <Background t={t} />
      <Khung tl={t} />
      <MainVisual url={v.mv} tl={t} />
      <TextRows rows={rows} tl={t} />
      <Logos tl={t} badge={v.badge} />
      <Bands tl={t} mv />
    </div>
    </MomoLookContext.Provider>
  );
}
