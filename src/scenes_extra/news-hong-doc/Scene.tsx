/* Design (React) version. Fixed styling: scene.module.css; captions, their cuts and the measured caption layout:
   shared.ts (only the clip's cover rect and the caption pieces' x / top / line-height are set inline). */
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { SceneProps } from '../_kit/types';
import { useFontsVersion } from '../_momo/Cover';
import type { Values } from './config';
import { FPS, TAG, W, H, captionAt, coverRect, durationOf, layCaption, lineBox, parseCaptions, polyD, videoTime } from './shared';
import s from './scene.module.css';

/** the clip, seeked to the scene time (no playback), object-fit: cover in the window */
function Clip({ url, t }: { url: string; t: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const v = ref.current;
    if (!v || v.readyState < 1) return;
    const vt = videoTime(t, v.duration);
    if (Math.abs(v.currentTime - vt) > 1e-3) v.currentTime = vt;
  });
  const r = size ? coverRect(size.w, size.h) : null;
  return <video ref={ref} src={url} muted playsInline preload="auto"
    onLoadedMetadata={e => { const v = e.currentTarget; setSize({ w: v.videoWidth, h: v.videoHeight }); v.currentTime = videoTime(t, v.duration); }}
    className={r ? s.clip : `${s.clip} ${s.clipWait}`} style={r ? { left: r.x, top: r.y, width: r.w, height: r.h } : undefined} />;
}

/** footage in the window: the clip, else the still, else nothing */
function footage(v: Values, t: number) {
  if (v.video) return <Clip url={v.video} t={t} />;
  return v.media ? <img className={s.media} src={v.media} alt="" /> : null;
}

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const id = useId().replace(/[^\w-]/g, '');
  const cap = captionAt(parseCaptions(v.captions), Math.min(t, durationOf(v.captions) - 1 / FPS));
  const laid = cap ? layCaption(cap) : null, lb = laid ? lineBox(laid.style) : null;
  const kind = cap?.head ? s.head : s.body;
  return (
    <div className={s.root}>
      {/* media window: footage (video, else the still) */}
      <div className={s.win}>
        {footage(v, t)}
      </div>
      {/* tag over the footage: two red slanted blocks + the fading bar, white logo + NEWS */}
      <svg className={s.full} width={W} height={H}>
        <defs>
          <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1={TAG.fade[0]} y1={0} x2={TAG.fade[1]} y2={0}>
            <stop offset="0" className={s.fade0} /><stop offset="1" className={s.fade1} />
          </linearGradient>
        </defs>
        <path className={s.tag} d={polyD(TAG.left)} />
        <path className={s.tag} d={polyD(TAG.news)} />
        <path d={polyD(TAG.strip)} fill={`url(#${id}f)`} />
      </svg>
      <img className={s.tagText} src={assets.tagText} alt="" />
      <img className={s.logo} src={assets.logo} alt="" />
      {/* lower panel: red ground, lettering, the gradient caption box (one image) */}
      <img className={s.plate} src={assets.plate} alt="" />
      {/* caption: hard cut, one colour per piece; headline squeezed horizontally (.head scaleX from its left edge) */}
      {laid && lb && laid.pieces.map((p, i) => (
        <span key={i} className={`${s.txt} ${kind}${p.hl ? ` ${s.hl}` : ''}`} style={{ left: p.x, top: p.base - lb.asc, lineHeight: `${lb.h}px` }}>{p.text}</span>
      ))}
    </div>
  );
}
