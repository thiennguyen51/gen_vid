/* Design (React) version of techday ad 24. Positions / motion: shared.ts (all computed from t); fixed styling:
   scene.module.css. */
import type { CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { mix } from '../../scenes/_kit/anim';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { measureW, runAt, BTN, BULBS, COINS, F, HEAD, SIGN, VL, blockT, bulbLit, coinDx, coinsVis, confetti, dividerDots, dividerK, headLayout, jackpotNumber, signT, sizeFor, subA, subDy, wordT, btnY, endBgOf } from './shared';
import type { Values } from './config';
import s from './scene.module.css';

function Sign({ t, v }: { t: number; v: Values }) {
  const st = signT(t), P = SIGN.pill, lit = bulbLit(t);
  if (!st.vis) return null;
  const ps = sizeFor(F.pill), pre = sizeFor(F.pre), big = sizeFor(F.big);
  const num = jackpotNumber(t, v.from, v.to), sp = measureW(' ', F.big.f, big, F.big.w) * SIGN.big.gap;
  const gap = measureW(' ', F.pre.f, pre, F.pre.w) * .9;
  const wPre = v.prefix ? measureW(v.prefix, F.pre.f, pre, F.pre.w) + gap : 0, wNum = measureW(num, F.big.f, big, F.big.w);
  const wTail = wNum + (v.unit ? sp + measureW(v.unit, F.big.f, big, F.big.w) : 0);
  const x0 = SIGN.big.cx - (wPre + wTail) / 2, dx = coinDx(t), C = SIGN.center;
  return (
    <div className={s.sign} style={{ transform: `translate(${st.cx - C.x}px, ${st.cy - C.y}px) rotate(${st.rot}deg) scale(${st.s})` }}>
      {/* frame: sign colour, lighter at the top; dark rim round the panel; white highlight line along the top */}
      <div className={s.frame} />
      {SIGN.hl.map(y => <div key={y} className={s.hl} style={{ top: y }} />)}
      <div className={s.rim} />
      <div className={s.panel} />
      <div className={s.edge} />
      {BULBS.map(([x, y], i) => <div key={i} className={`${s.bulb} ${lit[i] ? s.on : s.off}`} style={{ left: x - SIGN.bulbR, top: y - SIGN.bulbR }} />)}
      <div className={s.pill} />
      {v.pill && <span className={`${s.run} ${s.white}`} style={runAt({ x: P.cx - measureW(v.pill, F.pill.f, ps, F.pill.w) / 2, base: P.base, f: F.pill.f, size: ps, weight: F.pill.w })}>{v.pill}</span>}
      {v.prefix && <span className={`${s.run} ${s.accent}`} style={runAt({ x: x0, base: SIGN.big.base, f: F.pre.f, size: pre, weight: F.pre.w })}>{v.prefix}</span>}
      <span className={`${s.run} ${s.accent}`} style={runAt({ x: x0 + wPre, base: SIGN.big.base, f: F.big.f, size: big, weight: F.big.w })}>{num}</span>
      {v.unit && <span className={`${s.run} ${s.accent}`} style={runAt({ x: x0 + wPre + wNum + sp, base: SIGN.big.base, f: F.big.f, size: big, weight: F.big.w })}>{v.unit}</span>}
      {v.logos && <img src={v.logos} alt="" className={s.logos} />}
      {coinsVis(t) && v.coinL && <img src={v.coinL} alt="" className={s.coinL} style={{ left: COINS.l.x + dx }} />}
      {coinsVis(t) && v.coinR && <img src={v.coinR} alt="" className={s.coinR} style={{ left: COINS.r.x - dx }} />}
    </div>
  );
}

export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const vars = { '--endBg': endBgOf(v.theme), '--ink': v.ink, '--accent': v.accent, '--btn': v.btn,
    '--signTop': mix(v.sign, '#ffffff', .06), '--signBottom': mix(v.sign, '#000000', .07), '--signRim': mix(v.sign, '#000000', .2) } as CSSProperties;
  if (t >= VL.END) return (
    <div className={s.root} style={vars}>
      {v.endLogo && <img src={v.endLogo} alt="" className={s.endLogo} />}
    </div>
  );
  const bt = blockT(t), hl = headLayout(v.headline, v.sub, v.ink, v.accent), dk = dividerK(t), by = btnY(t);
  const bs = sizeFor(F.btn);
  return (
    <div className={s.root} style={vars}>
      {v.bg && <img src={v.bg} alt="" className={s.bg} />}
      <div className={s.head} style={{ transform: `translate(${bt.ax - bt.lx}px, ${bt.ay - bt.ly}px) scale(${bt.s})` }}>
        {hl.words.map(w => t >= wordT(w.k) && <span key={w.k} className={s.run} style={{ ...runAt(w), color: w.color }}>{w.text}</span>)}
        {dividerDots(dk).map((x, i) => <div key={i} className={s.dot} style={{ left: x - HEAD.div.d / 2 }} />)}
        {hl.sub && subA(t) > 0 && <span className={s.run} style={{ ...runAt({ ...hl.sub, base: hl.sub.base + subDy(t) }), color: hl.sub.color, opacity: subA(t) }}>{hl.sub.text}</span>}
      </div>
      <Sign t={t} v={v} />
      {by < VL.H && (
        <div className={s.btn} style={{ top: by }}>
          <span className={`${s.run} ${s.white}`} style={runAt({ x: BTN.cx - BTN.x - measureW(v.cta, F.btn.f, bs, F.btn.w) / 2, base: BTN.baseDy, f: F.btn.f, size: bs, weight: F.btn.w })}>{v.cta}</span>
        </div>
      )}
      {confetti(t).map((p, i) => (
        <div key={i} className={s.piece} style={{ left: p.x - p.w / 2, top: p.y - p.h / 2, width: p.w, height: p.h, background: p.color, transform: `rotate(${p.rot}deg) scaleY(${p.flip})` }} />
      ))}
    </div>
  );
}
