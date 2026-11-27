/* Design (React) version: two <video> of the same file, both seeked to the frame of t (no playback). */
import { useLayoutEffect, useRef, useState } from 'react';
import type { SceneProps } from '../_kit/types';
import type { Values } from './config';
import { BACK, fitBox, placeholderOf, videoTime, type Frame } from './shared';
import s from './scene.module.css';

function Seeked({ src, time, className, style, onSize }: { src: string; time: number; className: string; style?: React.CSSProperties; onSize?: (w: number, h: number) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => { const v = ref.current; if (v && v.readyState >= 1 && Math.abs(v.currentTime - time) > 1e-3) v.currentTime = time; });
  return <video ref={ref} src={src} muted playsInline preload="auto" className={className} style={style}
    onLoadedMetadata={e => { e.currentTarget.currentTime = time; onSize?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight); }} />;
}

export const makeScene = (fr: Frame) => function Scene({ t, values: v }: SceneProps<Values>) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const time = videoTime(v, t), f = size ? fitBox(size.w, size.h, fr) : null;
  return (
    <div className={s.root} style={{ background: v.bg }}>
      {!v.video && <img className={s.front} src={placeholderOf(fr)} alt="" style={{ left: 0, top: 0, width: fr.W, height: fr.H }} />}
      {v.video && (
        <>
          <Seeked src={v.video} time={time} className={s.back}
            style={{ filter: `blur(${BACK.blur}px) brightness(${1 - BACK.dim})`, transform: `scale(${BACK.scale})` }} />
          <Seeked src={v.video} time={time} className={s.front} onSize={(w, h) => setSize({ w, h })}
            style={f ? { left: f.x, top: f.y, width: f.w, height: f.h } : { opacity: 0 }} />
        </>
      )}
    </div>
  );
};
