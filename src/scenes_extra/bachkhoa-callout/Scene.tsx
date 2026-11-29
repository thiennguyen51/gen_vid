import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { ASSET, BAND, BOX, ICON, OFFSET, TICK, TICK_LEN, badgeW, bandCells, cardD, calloutFrame, iconOf, illScale, type FOOTER } from './shared';
import s from './scene.module.css';

/* Frame pieces (black, notched card, bands, footer). Fixed styling in scene.module.css; inline only what is computed
   (cell positions). */

/** url() for a CSS custom property, made absolute: a relative url() in var() resolves against the stylesheet that
    uses it (assets/ in the build), not the page */
const cssUrl = (u: string) => `url(${new URL(u, document.baseURI).href})`;

/** black frame + the card filled with `fill` (default CARD_BG; children are clipped to the card); `d`: its shape
    (the bottom-left notch as wide as the badge — cardD), else the one of scene.module.css */
function Card({ fill, d, children }: { fill?: string; d?: string; children?: ReactNode }) {
  return (
    <>
      <div className={s.black} />
      <div className={s.card} style={{ ...(fill ? { '--fill': fill } : {}), ...(d ? { clipPath: `path('${d}')` } : {}) } as CSSProperties}>{children}</div>
    </>
  );
}
/** the badge picture's width at the logo row's height, once loaded (null: none / loading) */
function useBadgeW(url: string) {
  const [got, setGot] = useState<{ url: string; w: number | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    const im = new Image();
    im.onload = () => setGot({ url, w: badgeW(im) });
    im.src = url;
    return () => { im.onload = null; };
  }, [url]);
  return url && got?.url === url ? got.w : null;
}

/** bands on the right edge; ts = source time (scene t + clip offset) */
function Bands({ ts }: { ts: number }) {
  return (
    <div className={s.bands} style={{ '--tex': cssUrl(ASSET.bandTex) } as CSSProperties}>
      {bandCells(ts).map((c, i) => <div key={i} className={c.solid ? s.solid : s.tex} style={{ left: c.x, top: c.y - BAND.y0 }} />)}
    </div>
  );
}

const FOOT = { card: [s.logo, s.badge] };   // = FOOTER.card
function Footer({ at = 'card', badge: url }: { at?: keyof typeof FOOTER; badge: string }) {
  const [logo, badge] = FOOT[at];
  return (
    <>
      <img className={logo} src={ASSET.logo} alt="" />
      {url && <img className={badge} src={url} alt="" style={{ width: 'auto' }} />}
    </>
  );
}

const RUN = { base: s.text, bold: s.bold, script: s.script };

function Icon({ kind, y, tick }: { kind: string; y: number; tick: number }) {
  const S = ICON.s, k = kind.trim();
  return (
    <div className={s.icon} style={{ top: y }}>
      <div className={s.iconFill} />
      <svg width={S} height={S} className={s.glyph}>
        {k === 'check' && tick > 0 && (
          <polyline className={s.tick} points={TICK.pts.map(p => p.join(',')).join(' ')} strokeDasharray={`${TICK_LEN * tick} ${TICK_LEN}`} />
        )}
        {k === 'clock' && (
          <>
            <circle className={s.clockFace} cx={S / 2} cy={S / 2} r={S * .25} />
            <polyline className={s.clockHands} points={`${S / 2},${S / 2 - S * .14} ${S / 2},${S / 2} ${S / 2 + S * .09},${S / 2 + S * .08}`} />
          </>
        )}
        {k !== 'check' && k !== 'clock' && k && <text className={s.label} x={S / 2} y={S / 2}>{k}</text>}
      </svg>
    </div>
  );
}

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const card = cardD(useBadgeW(v.badge));
  const f = calloutFrame(t, v), b = f.box, L = BOX.line, k = illScale(t);
  return (
    <div className={s.root} style={{ '--accent': v.accent } as CSSProperties}>
      <Card d={card}>
        {v.illus && <img className={s.illus} src={v.illus} alt="" style={{ transform: `scale(${k})` }} />}
        <div className={s.box} style={{ top: b.y, width: b.w, height: b.h }} />
        <div className={s.inside} style={{ top: b.y + L, width: b.w - L * 2, height: b.h - L * 2 }}>
          {f.lines.filter(l => l.show).map(l => l.runs.map((r, j) => (
            <span key={`${l.i}-${j}`} className={RUN[r.kind]} style={{ left: r.x - b.x - L, top: l.base + l.dy - r.asc - b.y - L, lineHeight: `${r.asc + r.desc}px` }}>{r.text}</span>
          )))}
        </div>
        <Icon kind={iconOf(v)} y={b.y + ICON.dy} tick={f.tick} />
      </Card>
      <Bands ts={t + OFFSET} />
      <Footer badge={v.badge} />
    </div>
  );
}
