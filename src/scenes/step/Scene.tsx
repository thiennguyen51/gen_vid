import { useState } from 'react';
import type { SceneProps } from '../_kit/types';
import { Background, Logos, TextRows, useFontsVersion, useImageSizes } from '../_momo/Cover';
import { MomoLookContext, momoLook } from '../_momo/look';
import { STEP_REVEAL } from '../_momo/motion';
import { StepCard } from '../_momo/Step';
import { MultiPhone } from '../_momo/Multi';
import { VideoPhone } from '../_momo/VideoPhone';
import { HEAD_SWAP } from '../_momo/multi.layout';
import { patternBack, phoneOut } from '../_momo/step.layout';
import type { Values } from './config';
import { bodyOf, shotsOf, shotsPlanOf, sourceOf, textOf, videoPlanOf } from './shared';
import s from './scene.module.css';

const SWAP_IN = { delay: 0, stagger: .09, lift: false };

export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const S = sourceOf(v), T = textOf(v);
  const [vsize, setVsize] = useState<{ w: number; h: number } | null>(null);
  const sizes = useImageSizes(S.items.map(it => it.src));
  const vp = videoPlanOf(S, T, vsize), shots = shotsOf(S, i => sizes[i]), sp = shotsPlanOf(T, shots);
  const swap = (vp ?? sp)?.swap ?? null, swapped = swap != null && t >= swap;
  const out = t - bodyOf(v), leave = phoneOut(out);   // leaving: back to the first frame
  return (
    <MomoLookContext.Provider value={momoLook(v.theme)}>
    <div className={s.root}>
      <Background t={t} k={patternBack(out)} />
      <StepCard />
      {S.mode === 'video' && <VideoPhone url={v.video} subs={S.subs} plan={vsize ? vp : null} tl={t} leave={leave} onSize={(w, h) => setVsize({ w, h })} />}
      {S.mode === 'shots' && shots && sp && <MultiPhone urls={S.items.map(it => it.src)} shots={shots} plan={sp} tl={t} leave={leave} />}
      {!swapped ? <TextRows rows={T.rows} tl={t} reveal={STEP_REVEAL} out={out} /> : (
        <>
          <TextRows rows={T.label} tl={t} reveal={STEP_REVEAL} out={out} />
          <TextRows rows={T.head} tl={t} reveal={STEP_REVEAL} out={t - swap!} />
          <TextRows rows={T.second!} tl={t - swap! - HEAD_SWAP} reveal={SWAP_IN} out={out} />
        </>
      )}
      <Logos tl={9} badge={v.badge} />
    </div>
    </MomoLookContext.Provider>
  );
}
