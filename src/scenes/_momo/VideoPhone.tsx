/* Design (React) phone playing the step's part of the screen recording — same layers as Multi.tsx, with a <video>. */
import { useContext, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { W, H } from './layout';
import { CARD_D, PhoneFrame } from './Step';
import { MomoLookContext } from './look';
import { DIM, HL_BORDER_W, SCREEN, SCREEN_MASK, dimRing, phoneY } from './step.layout';
import { videoFrame, type Sub, type VPlan } from './video.layout';

const full: CSSProperties = { position: 'absolute', left: 0, top: 0, width: W, height: H };
const svgFull: CSSProperties = { ...full, overflow: 'visible' };   // the phone group moves: SVG must not clip at 1920×1080

/** leave: 0 → 1 while the step leaves (phone back down behind the card) */
export function VideoPhone({ url, subs, plan, tl, onSize, leave = 0 }: { url: string; subs: Sub[]; plan: VPlan | null; tl: number; onSize: (w: number, h: number) => void; leave?: number }) {
  const look = useContext(MomoLookContext);
  const ref = useRef<HTMLVideoElement>(null);
  const f = plan ? videoFrame(tl, subs, plan) : null;
  useLayoutEffect(() => {   // the video shows the frame at the source time (seek, no playback)
    const v = ref.current;
    if (v && f && v.readyState >= 1 && Math.abs(v.currentTime - f.vt) > 1e-3) v.currentTime = f.vt;
  });
  const c = f?.cam, g = plan?.geom, m = f?.mark;
  return (
    <div style={{ ...full, clipPath: `path('${CARD_D}')` }}>
      <div style={{ ...full, transformOrigin: '0 0', transform: c ? `translateY(${phoneY(tl, c.dy, leave)}px) translate(${c.cx}px, ${c.cy}px) scale(${c.z}) translate(${-c.cx}px, ${-c.cy}px)` : `translateY(${phoneY(tl, 0, leave)}px)` }}>
        <div style={{ ...full, clipPath: `path('${SCREEN_MASK}')` }}>
          <div style={{ position: 'absolute', left: SCREEN.x - 8, top: SCREEN.y - 8, width: SCREEN.w + 16, height: SCREEN.h + 16, background: '#fff' }} />
          <video ref={ref} src={url} muted playsInline preload="auto"
            onLoadedMetadata={e => onSize(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
            style={g ? { position: 'absolute', left: g.dx, top: g.dy, width: g.dw, height: g.dh } : { position: 'absolute', opacity: 0, width: 1, height: 1 }} />
          {f?.R && f.dim > 0 && <svg width={W} height={H} style={svgFull}><path d={dimRing(f.R)} fillRule="evenodd" fill={`rgba(${DIM},${.42 * f.dim})`} /></svg>}
        </div>
        <PhoneFrame />
        {m && (
          <svg width={W} height={H} style={svgFull}>
            <rect x={m.R.x} y={m.R.y} width={m.R.w} height={m.R.h} rx={m.R.r} fill="none" stroke={look.hl} strokeWidth={HL_BORDER_W} opacity={m.a} />
            {m.tap?.ripple && <circle cx={m.cx} cy={m.cy} r={m.tap.ripple.r} fill="none" stroke={`rgba(${look.hlRgb},${m.tap.ripple.a})`} strokeWidth={m.tap.ripple.lw} />}
            {m.tap?.dot && (
              <g opacity={m.tap.dot.a}>
                <circle cx={m.cx} cy={m.cy} r={m.tap.dot.r} fill="rgba(255,255,255,.55)" stroke={`rgba(${look.hlRgb},.95)`} strokeWidth={3.5} />
                <circle cx={m.cx} cy={m.cy} r={m.tap.dot.r * .45} fill={`rgba(${look.hlRgb},.85)`} />
              </g>
            )}
          </svg>
        )}
      </div>
    </div>
  );
}
