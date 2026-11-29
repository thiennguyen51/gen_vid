/* Design (React) phone for a step with several screens — same layers as Step.tsx's Phone, per screen. */
import { useContext, type CSSProperties } from 'react';
import { W, H } from './layout';
import { CARD_D, PhoneFrame } from './Step';
import { MomoLookContext } from './look';
import { DIM, HL_BORDER_W, SCREEN, SCREEN_MASK, dimRing, phoneY } from './step.layout';
import { multiFrame, type Plan, type Shot } from './multi.layout';

const full: CSSProperties = { position: 'absolute', left: 0, top: 0, width: W, height: H };
const svgFull: CSSProperties = { ...full, overflow: 'visible' };   // the phone group moves: SVG must not clip at 1920×1080

/** leave: 0 → 1 while the step leaves (phone back down behind the card) */
export function MultiPhone({ urls, shots, plan, tl, leave = 0 }: { urls: string[]; shots: Shot[]; plan: Plan; tl: number; leave?: number }) {
  const look = useContext(MomoLookContext);
  const f = multiFrame(tl, shots, plan), c = f.cam, g = plan.geoms[f.k], m = f.mark;
  return (
    <div style={{ ...full, clipPath: `path('${CARD_D}')` }}>
      <div style={{ ...full, transformOrigin: '0 0', transform: `translateY(${phoneY(tl, c.dy, leave)}px) translate(${c.cx}px, ${c.cy}px) scale(${c.z}) translate(${-c.cx}px, ${-c.cy}px)` }}>
        <div style={{ ...full, clipPath: `path('${SCREEN_MASK}')` }}>
          <div style={{ position: 'absolute', left: SCREEN.x - 8, top: SCREEN.y - 8, width: SCREEN.w + 16, height: SCREEN.h + 16, background: '#fff' }} />
          <img src={urls[f.k]} alt="" style={{ position: 'absolute', left: g.dx, top: g.dy, width: g.dw, height: g.dh }} />
          {f.R && f.dim > 0 && <svg width={W} height={H} style={svgFull}><path d={dimRing(f.R)} fillRule="evenodd" fill={`rgba(${DIM},${.42 * f.dim})`} /></svg>}
        </div>
        <PhoneFrame />
        {m && (
          <svg width={W} height={H} style={svgFull}>
            <g>
                <rect x={m.R.x} y={m.R.y} width={m.R.w} height={m.R.h} rx={m.R.r} fill="none" stroke={look.hl} strokeWidth={HL_BORDER_W} opacity={m.a} />
                {m.tap?.ripple && <circle cx={m.cx} cy={m.cy} r={m.tap.ripple.r} fill="none" stroke={`rgba(${look.hlRgb},${m.tap.ripple.a})`} strokeWidth={m.tap.ripple.lw} />}
                {m.tap?.dot && (
                  <g opacity={m.tap.dot.a}>
                    <circle cx={m.cx} cy={m.cy} r={m.tap.dot.r} fill="rgba(255,255,255,.55)" stroke={`rgba(${look.hlRgb},.95)`} strokeWidth={3.5} />
                    <circle cx={m.cx} cy={m.cy} r={m.tap.dot.r * .45} fill={`rgba(${look.hlRgb},.85)`} />
                  </g>
                )}
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}
