import type { SceneProps } from '../_kit/types';
import { TEXT_ICON, coverRows } from '../_momo/layout';
import { Background, Bands, Card, Icon3D, Logos, TextRows, useFontsVersion } from '../_momo/Cover';
import { MomoLookContext, momoLook } from '../_momo/look';
import type { Values } from './config';
import s from './scene.module.css';

export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const rows = coverRows(TEXT_ICON, v.chip, v.title, v.sub);
  return (
    <MomoLookContext.Provider value={momoLook(v.theme)}>
    <div className={s.root}>
      <Background t={t} />
      <Card tl={t} />
      <Icon3D url={v.icon} tl={t} />
      <TextRows rows={rows} tl={t} />
      <Logos tl={t} badge={v.badge} />
      <Bands tl={t} mv={false} />
    </div>
    </MomoLookContext.Provider>
  );
}
