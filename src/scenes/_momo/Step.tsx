/* Design (React) building blocks of the MoMo step: card, phone with screen, highlight, tap. */
import { useContext, useId, type CSSProperties } from 'react';
import { CARD, W, H, notchD } from './layout';
import { MomoLookContext } from './look';
import { useImageUrl } from '../_kit/recolor';
import { FRAME, PHONE, STEP_CARD } from './step.layout';

export const CARD_D = notchD(CARD);
const full: CSSProperties = { position: 'absolute', left: 0, top: 0, width: W, height: H };
// the phone group moves (camera): its SVG layers must not clip at the frame's 1920×1080 viewport
const svgFull: CSSProperties = { ...full, overflow: 'visible' };

export function StepCard({ a = 1, s = 1 }: { a?: number; s?: number }) {
  const look = useContext(MomoLookContext), tex = useImageUrl(look.stepTex);
  if (a <= 0) return null;
  return (
    <div style={{ ...full, opacity: a, transform: `scale(${s})`, transformOrigin: `${(CARD.x0 + CARD.x1) / 2}px ${(CARD.y0 + CARD.y1) / 2}px`,
      clipPath: `path('${CARD_D}')`, background: look.stepBase }}>
      {tex && <img src={tex} alt="" style={{ ...full, opacity: STEP_CARD.alpha }} />}
    </div>
  );
}

export function PhoneFrame() {
  const id = useId(), F = FRAME, c = F.colors;
  return (
    <svg width={W} height={H} style={svgFull}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={PHONE.x} y1={0} x2={PHONE.x + PHONE.w} y2={0}>
          {F.rimStops.map(([o, col]) => <stop key={o} offset={o} stopColor={col} />)}
        </linearGradient>
      </defs>
      <path d={F.rim} fillRule="evenodd" fill={`url(#${id})`} />
      <path d={F.inner} fillRule="evenodd" fill={c.inner} />
      <path d={F.bezel} fillRule="evenodd" fill={c.bezel} />
      <path d={F.island} fill={c.island} />
      <circle cx={F.camera.cx} cy={F.camera.cy} r={F.camera.r1} fill={c.cam1} />
      <circle cx={F.camera.cx} cy={F.camera.cy} r={F.camera.r2} fill={c.cam2} />
      {F.buttons.map((d, i) => <path key={i} d={d} fill={c.button} />)}
    </svg>
  );
}
