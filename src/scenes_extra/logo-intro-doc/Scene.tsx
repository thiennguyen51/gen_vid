/* Design (React) version: fixed styling in scene.module.css; every piece is placed from the t-functions of
   shared.ts (no @keyframes) — only the per-frame values (boxes, opacity, blur, clip-path, alpha colours) inline. */
import { useId, type CSSProperties } from 'react';
import { parseImages, type SceneProps } from '../../scenes/_kit/types';
import { useImageSize } from '../../scenes/_momo/Cover';
import {
  rgba, W, H, WORDMARK, HAND, ORBITS, RING_DY, THIN_W, TINT_STOPS, WIPE_BLUR, WIPE_C, buttonAt, handAt, orbitsAt, colorsOf, palette, pinkAt,
  pulsesAt, revealAt, tintColor, wordmarkAt, SLOTS, slotAt,
} from './shared';
import type { Values } from './config';
import s from './scene.module.css';

const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h });
/** box of the circle of radius r about (x, y) */
const disk = (x: number, y: number, r: number) => box(x - r, y - r, 2 * r, 2 * r);
/** ring: border-box disk whose border (width w) is centred on radius r */
const ring = (x: number, y: number, r: number, w: number) => disk(x, y, r + w / 2);
/** box of the w-wide wordmark centred on (x, y), moved by (dx, dy) */
const wordmark = (x: number, y: number, w: number, dx = 0, dy = 0) => {
  const h = w * WORDMARK.h / WORDMARK.w;
  return box(x - w / 2 + dx, y - h / 2 + dy, w, h);
};

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  const P = palette(colorsOf(v.theme).pink, colorsOf(v.theme).stage), b = buttonAt(t), pink = pinkAt(t), orb = orbitsAt(t), rv = revealAt(t, b, !!v.next);
  const icons = parseImages(v.icons), hand = v.hand.trim() === '1' && v.handImg ? handAt(t, b) : null;
  const handSize = useImageSize(v.handImg), id = useId().replace(/:/g, '');
  const wm = wordmarkAt(t), tint = tintColor(colorsOf(v.theme).pink), blur = b && b.logo.blur > 0 ? `blur(${b.logo.blur}px)` : undefined;
  /* config colours and their shades → custom properties used by scene.module.css */
  const vars = {
    '--stage-top': P.stageTop, '--stage': P.stage, '--stage-bottom': P.stageBottom,
    '--pink-top': P.pinkTop, '--pink': colorsOf(v.theme).pink, '--pink-bottom': P.pinkBottom,
    '--shadow': P.shadow, '--side': P.side, '--rim-a': P.rimA, '--rim-b': P.rimB,
    '--face-a': P.faceA, '--face-b': P.faceB, '--face-line': P.faceLine, '--wipe': v.wipe,
    ...Object.fromEntries(TINT_STOPS.map(([, a], i) => [`--tint-${i}`, rgba(tint, a)])),
  } as CSSProperties;
  return (
    <div className={s.root} style={vars}>
      {/* faint orbit circles (2 px: .orbit) */}
      {orb && b && ORBITS.map(r => <div key={r} className={s.orbit} style={{ ...ring(b.x, b.y, r * b.s, 2), borderColor: rgba(P.ring, orb.a) }} />)}

      {/* pulses: halo disk, soft thin ring, dark ring (annulus ri..ro) */}
      {b && pulsesAt(t).map((p, i) => (
        <div key={i}>
          {p.halo > 0 && <div className={s.halo} style={{ ...disk(b.x, b.y + RING_DY, p.haloR), background: rgba(P.ring, p.halo) }} />}
          {p.thin > 0 && <div className={s.thin} style={{ ...ring(b.x, b.y + RING_DY, p.thinR, THIN_W), borderColor: rgba(P.ring, p.thin) }} />}
          {p.ring && <div className={s.ring} style={{ ...ring(b.x, b.y + RING_DY, (p.ring.ro + p.ring.ri) / 2, p.ring.ro - p.ring.ri),
            borderWidth: p.ring.ro - p.ring.ri, borderColor: rgba(P.ring, p.ring.a) }} />}
        </div>
      ))}

      {/* service icons */}
      {icons.length > 0 && SLOTS.map((sl, i) => {
        const at = slotAt(sl, t), src = icons[sl.icon % icons.length]?.src;
        return at && src && <img key={i} className={s.icon} src={src} alt="" style={{ ...disk(at.x, at.y, at.r), opacity: at.a }} />;
      })}

      {/* the button */}
      {b && <>
        <div className={s.shadow} style={{ ...disk(b.shadow.x, b.shadow.y, b.shadow.r), filter: `blur(${b.shadow.blur}px)` }} />
        <div className={s.side} style={disk(b.side.x, b.side.y, b.rim)} />
        <div className={s.rim} style={disk(b.x, b.y, b.rim)} />
        <div className={s.face} style={disk(b.x, b.y, b.face)} />
        {b.press > 0 && <div className={s.press} style={{ ...disk(b.x, b.y, b.face), opacity: .3 * b.press }} />}
        <img className={s.logoSide} src={assets.wordmark} alt="" style={{ ...wordmark(b.logo.x, b.logo.y, b.logo.w, b.extrude.dx, b.extrude.dy), filter: blur }} />
        <img className={s.logo} src={assets.wordmark} alt="" style={{ ...wordmark(b.logo.x, b.logo.y, b.logo.w), filter: blur }} />
      </>}

      {/* pink frame, then the soft circle it contracts to, with the white wordmark */}
      {pink && <>
        {pink.kind === 'full'
          ? <div className={s.pinkFrame} />
          : /* SVG blur: its filter region reaches past the frame, so the edge of the frame gets no light fringe
               (a CSS filter on a div is cut by the overflow clip first) */
            <svg width={W} height={H} className={s.pinkCircle}>
              <defs>
                <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={H}>
                  <stop offset={0} className={s.stopTop} /><stop offset={.5} className={s.stopMid} /><stop offset={1} className={s.stopBottom} />
                </linearGradient>
                <filter id={`${id}f`} filterUnits="userSpaceOnUse" x={-W} y={-H} width={3 * W} height={3 * H}>
                  <feGaussianBlur stdDeviation={WIPE_BLUR} />
                </filter>
              </defs>
              <circle cx={WIPE_C.x} cy={WIPE_C.y} r={pink.r} fill={`url(#${id}g)`} filter={`url(#${id}f)`} />
            </svg>}
        <img className={s.wordmark} src={assets.wordmark} alt="" style={wordmark(wm.x, wm.y, wm.w)} />
      </>}

      {/* optional hand (width: .hand) */}
      {hand && handSize && <img className={s.hand} src={v.handImg} alt="" style={{ left: hand.x, top: hand.y, height: HAND.w * handSize.h / handSize.w }} />}

      {/* end reveal: top haze, next shot (or the wipe colour) inside a growing circle, soft white edge */}
      {rv && <>
        {rv.tint > 0 && <div className={s.tint} style={{ opacity: rv.tint }} />}
        <div className={s.reveal} style={{ clipPath: `circle(${rv.r}px at ${rv.x}px ${rv.y}px)`, opacity: rv.a }}>
          {v.next && <img className={s.next} src={v.next} alt="" />}
        </div>
        {rv.glow > 0 && (
          <svg width={W} height={H} className={s.glow}>
            <filter id={`${id}e`} filterUnits="userSpaceOnUse" x={-W} y={-H} width={3 * W} height={3 * H}><feGaussianBlur stdDeviation={10} /></filter>
            <circle cx={rv.x} cy={rv.y} r={rv.r + 6} stroke={`rgba(255,255,255,${rv.glow.toFixed(3)})`} filter={`url(#${id}e)`} />
          </svg>
        )}
      </>}
    </div>
  );
}
