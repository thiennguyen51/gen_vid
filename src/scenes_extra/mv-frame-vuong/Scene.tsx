/* Design (React) version. Fixed styling: scene.module.css; text fit and positions shared with the canvas: shared.ts;
   the MV <video> is seeked to t (no playback). */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { stripesCss, useFontsVersion } from '../../scenes/_momo/Cover';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { WIN_C, WIN_D, chipStripe, coverRect, inFrame, layout, lineBoxOf, videoTime } from './shared';
import s from './scene.module.css';

/** one line of text (font from its class), baseline at `base`: top / line-height from the measured line box of `font` */
function Text({ className, font, x, base, a = 1, children }: { className: string; font: string; x?: number; base: number; a?: number; children: string }) {
  const lb = lineBoxOf(font);
  return <span className={`${s.txt} ${className}`} style={{ left: x, top: base - lb.asc, lineHeight: `${lb.h}px`, opacity: a }}>{children}</span>;
}

/** the MV, seeked to the scene time, object-fit: cover in the window */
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

/** footage in the window: the MV, else the still, else nothing */
function footage(v: Values, t: number) {
  if (v.video) return <Clip url={v.video} t={t} />;
  return v.still ? <img className={s.still} src={v.still} alt="" /> : null;
}

export function Scene({ t, assets, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const L = layout(v), c = L.chip, f = inFrame(t), cr = f.chipRow, open = c.w * f.chipOpen;
  const sizes = { '--title-size': `${L.title.size}px`, '--chip-size': `${c.size}px`, '--credit-size': `${L.credit.size}px` } as CSSProperties;
  return (
    <div className={s.root} style={sizes}>
      <img className={s.logo} src={assets.logo} alt="" style={{ opacity: f.logo }} />
      {v.title && <Text className={s.title} font={L.title.font} base={L.title.base + f.title.dy} a={f.title.a}>{v.title}</Text>}
      {v.chip && (
        <>
          {/* the box opens from its centre (width open); its stripes and text stay in place, clipped by it */}
          <div className={s.chip} style={{ left: c.x + (c.w - open) / 2, top: c.top + cr.dy, width: open, height: c.h, opacity: cr.a, overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: -(c.w - open) / 2, top: 0, width: c.w, height: c.h, background: stripesCss(v.chipColor, chipStripe(v.chipColor), c.stripes) }} />
            <Text className={s.chipText} font={c.font} x={c.textX - c.x - (c.w - open) / 2} base={c.base - c.top}>{v.chip}</Text>
          </div>
        </>
      )}
      {L.credit.words.map((w, i) => <Text key={i} className={s.credit} font={L.credit.font} x={w.x} base={L.credit.base + f.credit.dy} a={f.credit.a}>{w.text}</Text>)}
      {/* MV window: notched clip, video (else the still) covering the window; scales / fades in */}
      <div className={s.win} style={{ clipPath: `path('${WIN_D}')`, opacity: f.win.a, transform: `scale(${f.win.s})`, transformOrigin: `${WIN_C.x}px ${WIN_C.y}px` }}>
        {footage(v, t)}
      </div>
    </div>
  );
}
